#pragma once

#include "math.hpp"

namespace windsim {

struct MassPropertiesData {
    double totalMassKg = 1000.0;
    Vec3d cgLocal = {0.0, 0.0, 0.0};
    Mat3 inertiaBody;
    Mat3 invInertiaBody;
};

struct RigidBodyStateData {
    Vec3d posCG = {0.0, 0.0, 0.0};
    Quat quat = {0.0f, 0.0f, 0.0f, 1.0f};
    Vec3d velCG = {0.0, 0.0, 0.0};
    Vec3d angMom = {0.0, 0.0, 0.0};
    Vec3d omega = {0.0, 0.0, 0.0};
};

inline bool isFiniteRigidBody(const RigidBodyStateData& s) {
    return isFiniteVec3d(s.posCG) && isFiniteVec3d(s.velCG) &&
           isFiniteVec3d(s.angMom) && isFiniteVec3d(s.omega) &&
           std::isfinite(s.quat.x) && std::isfinite(s.quat.y) &&
           std::isfinite(s.quat.z) && std::isfinite(s.quat.w);
}

inline Vec3d getHullOriginWorld(const RigidBodyStateData& state, const MassPropertiesData& massProps) {
    Vec3d cgOff = quatRotateVec3d(state.quat, massProps.cgLocal);
    return v3Sub(state.posCG, cgOff);
}

inline Mat3 computeWorldInvInertia(const Quat& quat, const MassPropertiesData& massProps) {
    Mat3 R = mat3FromQuat(quat);
    return mat3Mul(mat3Mul(R, massProps.invInertiaBody), mat3Transpose(R));
}

inline Vec3d gravityForce(const MassPropertiesData& massProps) {
    return {0.0, 0.0, -massProps.totalMassKg * GRAVITY_D};
}

inline void stepRigidBodyStabilized(
    RigidBodyStateData& state,
    const MassPropertiesData& massProps,
    const Vec3d& netForceWorld,
    const Vec3d& netTorqueWorld,
    double dt
) {
    if (!isFiniteVec3d(netForceWorld) || !isFiniteVec3d(netTorqueWorld) || !std::isfinite(dt) || dt <= 0.0) {
        return;
    }

    const double invMass = 1.0 / std::max(1.0, massProps.totalMassKg);
    const Mat3 invIWorld = computeWorldInvInertia(state.quat, massProps);

    // 1. Linear velocity update with explicit-damping overshoot & acceleration guard
    Vec3d dVel = v3Scale(netForceWorld, invMass * dt);
    const double vSpeed = v3Len(state.velCG);
    if (vSpeed > 0.25) {
        Vec3d vDir = v3Scale(state.velCG, 1.0 / vSpeed);
        double dvAlong = v3Dot(dVel, vDir);
        double maxOppose = -0.75 * vSpeed;
        if (dvAlong < maxOppose) {
            dVel = v3AddScaled(dVel, vDir, maxOppose - dvAlong);
        }
    }
    const double maxDVel = 6.0 * GRAVITY_D * dt;
    const double dVelMag = v3Len(dVel);
    if (dVelMag > maxDVel && dVelMag > 1e-9) {
        dVel = v3Scale(dVel, maxDVel / dVelMag);
    }

    Vec3d newVel = v3Add(state.velCG, dVel);
    const double newSpeed = v3Len(newVel);
    if (newSpeed > 35.0) {
        newVel = v3Scale(newVel, 35.0 / newSpeed);
    }
    state.velCG = newVel;
    state.posCG = v3AddScaled(state.posCG, state.velCG, dt);

    // 2. Angular velocity update with explicit-damping overshoot & acceleration guard
    Vec3d dOmega = mat3MulVec3d(invIWorld, v3Scale(netTorqueWorld, dt));
    const double wSpeed = v3Len(state.omega);
    if (wSpeed > 0.08) {
        Vec3d wDir = v3Scale(state.omega, 1.0 / wSpeed);
        double dwAlong = v3Dot(dOmega, wDir);
        double maxOpposeW = -0.75 * wSpeed;
        if (dwAlong < maxOpposeW) {
            dOmega = v3AddScaled(dOmega, wDir, maxOpposeW - dwAlong);
        }
    }
    const double maxDOmega = 12.0 * dt;
    const double dOmegaMag = v3Len(dOmega);
    if (dOmegaMag > maxDOmega && dOmegaMag > 1e-9) {
        dOmega = v3Scale(dOmega, maxDOmega / dOmegaMag);
    }

    Vec3d newOmega = v3Add(state.omega, dOmega);
    const double newWMag = v3Len(newOmega);
    if (newWMag > 5.0) {
        newOmega = v3Scale(newOmega, 5.0 / newWMag);
    }

    // Integrate orientation & resync angular momentum
    state.quat = quatIntegrateWorldOmega(state.quat, newOmega, dt);
    const Mat3 R = mat3FromQuat(state.quat);
    const Mat3 Iworld = mat3Mul(mat3Mul(R, massProps.inertiaBody), mat3Transpose(R));
    state.omega = newOmega;
    state.angMom = mat3MulVec3d(Iworld, newOmega);
}

} // namespace windsim
