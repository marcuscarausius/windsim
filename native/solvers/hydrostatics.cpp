// Exact Clipped-Triangle 3D Hydrostatics + ITTC-57 Friction + 3-Band Kelvin-Wake Pressure Gather
// Matches src/physics/hydrostaticsCpu.ts & hydrostatics.wgsl step-for-step.

#include "solvers/hydrostatics.hpp"
#include <algorithm>
#include <cmath>

namespace windsim {

const HydroResult& HydrostaticsHwy::compute(
    const HullMeshData& mesh,
    const RigidBodyStateData& state,
    const MassPropertiesData& massProps,
    const SeaStateData& sea,
    double time,
    const HydroDampingConfig& damping,
    bool writeTriMetrics,
    const KelvinWakeHwy* wake
) {
    const int triCount = mesh.triCount;
    const int vertCount = mesh.vertCount;
    result_.forceWorld = {0.0, 0.0, 0.0};
    result_.torqueWorld = {0.0, 0.0, 0.0};
    result_.buoyancyForceZ = 0.0;
    result_.waveForceWorld = {0.0, 0.0, 0.0};
    result_.viscousDragN = 0.0;
    result_.submergedVolume = 0.0;
    result_.wettedArea = 0.0;
    result_.centerOfBuoyancyWorld = state.posCG;
    result_.submergedTriCount = 0;

    if (writeTriMetrics) {
        result_.triMetrics.assign(static_cast<size_t>(std::max(0, triCount)) * 4, 0.0f);
    }
    if (triCount <= 0 || vertCount <= 0) return result_;

    if (static_cast<int>(wVerts_.size()) < vertCount * 3) {
        wVerts_.resize(static_cast<size_t>(vertCount) * 3);
        wEta_.resize(static_cast<size_t>(vertCount));
    }

    const Vec3d hullOrigin = getHullOriginWorld(state, massProps);
    const double qx = state.quat.x, qy = state.quat.y, qz = state.quat.z, qw = state.quat.w;
    const double r00 = 1.0 - 2.0 * (qy * qy + qz * qz), r01 = 2.0 * (qx * qy - qz * qw), r02 = 2.0 * (qx * qz + qy * qw);
    const double r10 = 2.0 * (qx * qy + qz * qw), r11 = 1.0 - 2.0 * (qx * qx + qz * qz), r12 = 2.0 * (qy * qz - qx * qw);
    const double r20 = 2.0 * (qx * qz - qy * qw), r21 = 2.0 * (qy * qz + qx * qw), r22 = 1.0 - 2.0 * (qx * qx + qy * qy);
    const double ox = hullOrigin.x, oy = hullOrigin.y, oz = hullOrigin.z;
    const float* pos = mesh.positions.data();
    double* wv = wVerts_.data();
    double* we = wEta_.data();

    for (int i = 0; i < vertCount; ++i) {
        const size_t o = static_cast<size_t>(i) * 3;
        const double lx = pos[o], ly = pos[o + 1], lz = pos[o + 2];
        const double wx = ox + r00 * lx + r01 * ly + r02 * lz;
        const double wy = oy + r10 * lx + r11 * ly + r12 * lz;
        const double wz = oz + r20 * lx + r21 * ly + r22 * lz;
        wv[o] = wx; wv[o + 1] = wy; wv[o + 2] = wz;
        we[i] = evalWaterHeight(wx, wy, time, sea);
    }

    const Vec3d fwdWorld = {r00, r10, r20};
    const double rho = SEAWATER_DENSITY_D;
    const double rhoG = rho * GRAVITY_D;
    const uint32_t* indices = mesh.indices.data();
    const double cgx = state.posCG.x, cgy = state.posCG.y, cgz = state.posCG.z;
    const double vcx = state.velCG.x, vcy = state.velCG.y, vcz = state.velCG.z;
    const double omx = state.omega.x, omy = state.omega.y, omz = state.omega.z;

    double fx = 0.0, fy = 0.0, fz = 0.0;
    double tx = 0.0, ty = 0.0, tz = 0.0;
    double wfx = 0.0, wfy = 0.0, wfz = 0.0;
    double viscDragAcc = 0.0;
    double buoyFz = 0.0;
    double subVol = 0.0;
    double wetArea = 0.0;
    double bmx = 0.0, bmy = 0.0, bmz = 0.0;
    int submergedTriCount = 0;

    struct SubOut { double area; double meanP; double dragMag; };

    auto accumulateSubTri = [&](
        const Vec3d& a, const Vec3d& b, const Vec3d& c,
        double ha, double hb, double hc,
        double ea, double eb, double ec
    ) -> SubOut {
        const Vec3d ab = v3Sub(b, a);
        const Vec3d ac = v3Sub(c, a);
        const Vec3d cross = v3Cross(ab, ac);
        const double area2 = v3Len(cross);
        if (area2 < 1e-10) return {0.0, 0.0, 0.0};

        const double area = 0.5 * area2;
        const double invA2 = 1.0 / area2;
        const double nx = cross.x * invA2, ny = cross.y * invA2, nz = cross.z * invA2;

        const double hSum = ha + hb + hc;
        const double hMean = hSum / 3.0;
        const double meanP = rhoG * hMean;

        const double fMag = -meanP * area;
        const double fhx = fMag * nx, fhy = fMag * ny, fhz = fMag * nz;

        double cpx, cpy, cpz;
        if (hSum > 1e-9) {
            const double wa = 2.0 * ha + hb + hc;
            const double wb = ha + 2.0 * hb + hc;
            const double wc = ha + hb + 2.0 * hc;
            const double invDen = 1.0 / (4.0 * hSum);
            cpx = (wa * a.x + wb * b.x + wc * c.x) * invDen;
            cpy = (wa * a.y + wb * b.y + wc * c.y) * invDen;
            cpz = (wa * a.z + wb * b.z + wc * c.z) * invDen;
        } else {
            cpx = (a.x + b.x + c.x) / 3.0;
            cpy = (a.y + b.y + c.y) / 3.0;
            cpz = (a.z + b.z + c.z) / 3.0;
        }

        const double rx = cpx - cgx, ry = cpy - cgy, rz = cpz - cgz;
        fx += fhx; fy += fhy; fz += fhz;
        tx += ry * fhz - rz * fhy;
        ty += rz * fhx - rx * fhz;
        tz += rx * fhy - ry * fhx;

        buoyFz += fhz;
        wetArea += area;

        const double dV = -area * hMean * nz;
        subVol += dV;
        bmx += cpx * dV;
        bmy += cpy * dV;
        const double h2Mean = (ha * ha + hb * hb + hc * hc + ha * hb + hb * hc + hc * ha) / 6.0;
        const double etaMean = (ea + eb + ec) / 3.0;
        bmz += area * nz * (-etaMean * hMean + 0.5 * h2Mean);

        double dragMag = 0.0;
        if (damping.enabled) {
            const double cx = (a.x + b.x + c.x) / 3.0;
            const double cy = (a.y + b.y + c.y) / 3.0;
            const double cz = (a.z + b.z + c.z) / 3.0;
            const double rdx = cx - cgx, rdy = cy - cgy, rdz = cz - cgz;

            const Vec3d vWater = evalWaterVelocity(cx, cy, time, sea);
            const double vx = vcx + (omy * rdz - omz * rdy) - vWater.x;
            const double vy = vcy + (omz * rdx - omx * rdz) - vWater.y;
            const double vz = vcz + (omx * rdy - omy * rdx) - vWater.z;

            const double vn = vx * nx + vy * ny + vz * nz;
            const double vFwdScalar = vx * fwdWorld.x + vy * fwdWorld.y + vz * fwdWorld.z;
            const double nDotFwd = nx * fwdWorld.x + ny * fwdWorld.y + nz * fwdWorld.z;
            const double vnFwd = vFwdScalar * nDotFwd;
            const double vnCross = vn - vnFwd;
            const double vnEff = vnCross + static_cast<double>(damping.longitudinalFormScale) * vnFwd;

            const double cn = (vnEff >= 0.0) ? damping.cnPush : damping.cnPull;
            const double fn = -(0.5 * rho * cn * std::fabs(vnEff) * vnEff + damping.cLinNormal * vnEff) * area;

            const double vtx = vx - vn * nx, vty = vy - vn * ny, vtz = vz - vn * nz;
            const double vtSpeed = std::sqrt(vtx * vtx + vty * vty + vtz * vtz);
            const double vtFwdMag = vtx * fwdWorld.x + vty * fwdWorld.y + vtz * fwdWorld.z;
            const double vtFwdX = vtFwdMag * fwdWorld.x;
            const double vtFwdY = vtFwdMag * fwdWorld.y;
            const double vtFwdZ = vtFwdMag * fwdWorld.z;
            const double vtCrossX = vtx - vtFwdX;
            const double vtCrossY = vty - vtFwdY;
            const double vtCrossZ = vtz - vtFwdZ;

            const double skinCoeff = -(0.5 * rho * damping.cfTangent * vtSpeed) * area;
            const double linFwdCoeff = -(damping.cLinTangent * 0.03) * area;
            const double linCrossCoeff = -static_cast<double>(damping.cLinTangent) * area;

            const double fdx = fn * nx + skinCoeff * vtx + linFwdCoeff * vtFwdX + linCrossCoeff * vtCrossX;
            const double fdy = fn * ny + skinCoeff * vty + linFwdCoeff * vtFwdY + linCrossCoeff * vtCrossY;
            const double fdz = fn * nz + skinCoeff * vtz + linFwdCoeff * vtFwdZ + linCrossCoeff * vtCrossZ;
            dragMag = std::sqrt(fdx * fdx + fdy * fdy + fdz * fdz);

            viscDragAcc += -(fdx * fwdWorld.x + fdy * fwdWorld.y + fdz * fwdWorld.z);

            fx += fdx; fy += fdy; fz += fdz;
            tx += rdy * fdz - rdz * fdy;
            ty += rdz * fdx - rdx * fdz;
            tz += rdx * fdy - rdy * fdx;
        }
        return {area, meanP, dragMag};
    };

    float* triMetrics = writeTriMetrics ? result_.triMetrics.data() : nullptr;

    for (int t = 0; t < triCount; ++t) {
        const uint32_t i0 = indices[t * 3 + 0];
        const uint32_t i1 = indices[t * 3 + 1];
        const uint32_t i2 = indices[t * 3 + 2];

        const size_t o0 = static_cast<size_t>(i0) * 3;
        const size_t o1 = static_cast<size_t>(i1) * 3;
        const size_t o2 = static_cast<size_t>(i2) * 3;
        const Vec3d w0 = {wv[o0], wv[o0 + 1], wv[o0 + 2]};
        const Vec3d w1 = {wv[o1], wv[o1 + 1], wv[o1 + 2]};
        const Vec3d w2 = {wv[o2], wv[o2 + 1], wv[o2 + 2]};

        const double e0 = we[i0], e1 = we[i1], e2 = we[i2];
        const double h0 = e0 - w0.z, h1 = e1 - w1.z, h2 = e2 - w2.z;
        const int s0 = (h0 > 0.0) ? 1 : 0;
        const int s1 = (h1 > 0.0) ? 1 : 0;
        const int s2 = (h2 > 0.0) ? 1 : 0;
        const int subCount = s0 + s1 + s2;
        if (subCount == 0) continue;

        submergedTriCount++;
        const Vec3d fullCross = v3Cross(v3Sub(w1, w0), v3Sub(w2, w0));
        const double fullArea2 = v3Len(fullCross);
        const double fullArea = 0.5 * fullArea2;
        double triWetArea = 0.0, triPressureAcc = 0.0, triDrag = 0.0;

        if (subCount == 3) {
            SubOut r = accumulateSubTri(w0, w1, w2, h0, h1, h2, e0, e1, e2);
            triWetArea = r.area;
            triPressureAcc = r.meanP * r.area;
            triDrag = r.dragMag;
        } else if (subCount == 1) {
            Vec3d a = w0, b = w1, c = w2;
            double ha = h0, hb = h1, hc = h2;
            double ea = e0, eb = e1, ec = e2;
            if (s1 == 1) {
                a = w1; b = w2; c = w0;
                ha = h1; hb = h2; hc = h0;
                ea = e1; eb = e2; ec = e0;
            } else if (s2 == 1) {
                a = w2; b = w0; c = w1;
                ha = h2; hb = h0; hc = h1;
                ea = e2; eb = e0; ec = e1;
            }
            const double tab = ha / (ha - hb);
            const double tac = ha / (ha - hc);
            const Vec3d pab = v3Lerp(a, b, tab);
            const Vec3d pac = v3Lerp(a, c, tac);
            const double eab = ea + (eb - ea) * tab;
            const double eac = ea + (ec - ea) * tac;
            SubOut r = accumulateSubTri(a, pab, pac, ha, 0.0, 0.0, ea, eab, eac);
            triWetArea = r.area;
            triPressureAcc = r.meanP * r.area;
            triDrag = r.dragMag;
        } else {
            Vec3d a = w0, b = w1, c = w2;
            double ha = h0, hb = h1, hc = h2;
            double ea = e0, eb = e1, ec = e2;
            if (s1 == 0) {
                a = w1; b = w2; c = w0;
                ha = h1; hb = h2; hc = h0;
                ea = e1; eb = e2; ec = e0;
            } else if (s2 == 0) {
                a = w2; b = w0; c = w1;
                ha = h2; hb = h0; hc = h1;
                ea = e2; eb = e0; ec = e1;
            }
            const double tab = ha / (ha - hb);
            const double tac = ha / (ha - hc);
            const Vec3d pab = v3Lerp(a, b, tab);
            const Vec3d pac = v3Lerp(a, c, tac);
            const double eab = ea + (eb - ea) * tab;
            const double eac = ea + (ec - ea) * tac;
            SubOut r1 = accumulateSubTri(pab, b, c, 0.0, hb, hc, eab, eb, ec);
            SubOut r2 = accumulateSubTri(pab, c, pac, 0.0, hc, 0.0, eab, ec, eac);
            triWetArea = r1.area + r2.area;
            triPressureAcc = r1.meanP * r1.area + r2.meanP * r2.area;
            triDrag = r1.dragMag + r2.dragMag;
        }

        // Exact transpose Kelvin-wake depth-attenuated pressure feedback
        if (damping.wakeEnabled && wake != nullptr && fullArea2 > 1e-10) {
            const double nx = fullCross.x / fullArea2;
            const double ny = fullCross.y / fullArea2;
            const double nz = fullCross.z / fullArea2;
            const double cx = (w0.x + w1.x + w2.x) / 3.0;
            const double cy = (w0.y + w1.y + w2.y) / 3.0;
            const double cz = (w0.z + w1.z + w2.z) / 3.0;
            const double etaC = (e0 + e1 + e2) / 3.0;
            const double depth = std::max(0.0, etaC - cz);

            const double etaAtt = wake->sampleWakeAtDepth(cx, cy, depth);
            const double fwMag = -rhoG * etaAtt * triWetArea;
            const double dfwx = fwMag * nx, dfwy = fwMag * ny, dfwz = fwMag * nz;
            const double rx = cx - cgx, ry = cy - cgy, rz = cz - cgz;

            wfx += dfwx; wfy += dfwy; wfz += dfwz;
            fx += dfwx; fy += dfwy; fz += dfwz;
            tx += ry * dfwz - rz * dfwy;
            ty += rz * dfwx - rx * dfwz;
            tz += rx * dfwy - ry * dfwx;
        }

        if (triMetrics) {
            const size_t mo = static_cast<size_t>(t) * 4;
            triMetrics[mo + 0] = (fullArea > 1e-10) ? static_cast<float>(std::min(1.0, triWetArea / fullArea)) : 0.0f;
            triMetrics[mo + 1] = (triWetArea > 1e-10) ? static_cast<float>(triPressureAcc / triWetArea) : 0.0f;
            triMetrics[mo + 2] = static_cast<float>(triWetArea);
            triMetrics[mo + 3] = static_cast<float>(triDrag);
        }
    }

    result_.forceWorld = {fx, fy, fz};
    result_.torqueWorld = {tx, ty, tz};
    result_.buoyancyForceZ = buoyFz;
    result_.waveForceWorld = {wfx, wfy, wfz};
    result_.viscousDragN = viscDragAcc;
    result_.submergedVolume = subVol;
    result_.wettedArea = wetArea;
    result_.centerOfBuoyancyWorld = (subVol > 1e-6)
        ? Vec3d{bmx / subVol, bmy / subVol, bmz / subVol}
        : state.posCG;
    result_.submergedTriCount = submergedTriCount;

    return result_;
}

} // namespace windsim
