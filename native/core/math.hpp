#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace windsim {

static constexpr double PI_D = 3.14159265358979323846;
static constexpr float PI_F = 3.14159265358979323846f;
static constexpr float HALF_PI_F = 1.57079632679489661923f;
static constexpr float INV_4PI_F = 0.07957747154594767f;
static constexpr float TWO_INV_4PI_F = 0.15915494309189535f;
static constexpr float INV_2SQRTPI_F = 0.28209479177387814f;
static constexpr double INV_4PI_D = 1.0 / (4.0 * PI_D);
static constexpr double TWO_INV_4PI_D = 2.0 * INV_4PI_D;
static constexpr double INV_2SQRTPI_D = 0.28209479177387814347;

static constexpr double GRAVITY_D = 9.80665;
static constexpr float GRAVITY_F = 9.80665f;
static constexpr double SEAWATER_DENSITY_D = 1025.0;
static constexpr float SEAWATER_DENSITY_F = 1025.0f;
static constexpr double AIR_DENSITY_D = 1.225;
static constexpr float AIR_DENSITY_F = 1.225f;
static constexpr double SEAWATER_KINEMATIC_VISC_D = 1.19e-6;

struct Vec3 {
    float x = 0.0f;
    float y = 0.0f;
    float z = 0.0f;
};

struct Vec3d {
    double x = 0.0;
    double y = 0.0;
    double z = 0.0;
};

struct Quat {
    float x = 0.0f;
    float y = 0.0f;
    float z = 0.0f;
    float w = 1.0f;
};

// Column-major 3x3 matrix matching src/math/mat.ts (index = col * 3 + row)
struct Mat3 {
    float m[9] = {
        1.0f, 0.0f, 0.0f,
        0.0f, 1.0f, 0.0f,
        0.0f, 0.0f, 1.0f
    };
};

inline Vec3 vec3(float x, float y, float z) { return {x, y, z}; }
inline Vec3d vec3d(double x, double y, double z) { return {x, y, z}; }
inline Vec3 toVec3(const Vec3d& v) { return {static_cast<float>(v.x), static_cast<float>(v.y), static_cast<float>(v.z)}; }
inline Vec3d toVec3d(const Vec3& v) { return {static_cast<double>(v.x), static_cast<double>(v.y), static_cast<double>(v.z)}; }

inline bool isFiniteFloat(float v) { return std::isfinite(v); }
inline bool isFiniteDouble(double v) { return std::isfinite(v); }
inline bool isFiniteVec3(const Vec3& v) { return std::isfinite(v.x) && std::isfinite(v.y) && std::isfinite(v.z); }
inline bool isFiniteVec3d(const Vec3d& v) { return std::isfinite(v.x) && std::isfinite(v.y) && std::isfinite(v.z); }

inline Vec3 v3Add(const Vec3& a, const Vec3& b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
inline Vec3 v3Sub(const Vec3& a, const Vec3& b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
inline Vec3 v3Scale(const Vec3& a, float s) { return {a.x * s, a.y * s, a.z * s}; }
inline Vec3 v3AddScaled(const Vec3& a, const Vec3& b, float s) { return {a.x + b.x * s, a.y + b.y * s, a.z + b.z * s}; }
inline float v3Dot(const Vec3& a, const Vec3& b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline Vec3 v3Cross(const Vec3& a, const Vec3& b) {
    return {
        a.y * b.z - a.z * b.y,
        a.z * b.x - a.x * b.z,
        a.x * b.y - a.y * b.x
    };
}
inline float v3LenSq(const Vec3& a) { return a.x * a.x + a.y * a.y + a.z * a.z; }
inline float v3Len(const Vec3& a) { return std::sqrt(v3LenSq(a)); }
inline Vec3 v3Normalize(const Vec3& a) {
    float l = v3Len(a);
    if (l < 1e-12f) return {0.0f, 0.0f, 0.0f};
    float inv = 1.0f / l;
    return {a.x * inv, a.y * inv, a.z * inv};
}
inline Vec3 v3Lerp(const Vec3& a, const Vec3& b, float t) {
    return {a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t};
}

inline Vec3d v3Add(const Vec3d& a, const Vec3d& b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
inline Vec3d v3Sub(const Vec3d& a, const Vec3d& b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
inline Vec3d v3Scale(const Vec3d& a, double s) { return {a.x * s, a.y * s, a.z * s}; }
inline Vec3d v3AddScaled(const Vec3d& a, const Vec3d& b, double s) { return {a.x + b.x * s, a.y + b.y * s, a.z + b.z * s}; }
inline double v3Dot(const Vec3d& a, const Vec3d& b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline Vec3d v3Cross(const Vec3d& a, const Vec3d& b) {
    return {
        a.y * b.z - a.z * b.y,
        a.z * b.x - a.x * b.z,
        a.x * b.y - a.y * b.x
    };
}
inline double v3LenSq(const Vec3d& a) { return a.x * a.x + a.y * a.y + a.z * a.z; }
inline double v3Len(const Vec3d& a) { return std::sqrt(v3LenSq(a)); }
inline Vec3d v3Normalize(const Vec3d& a) {
    double l = v3Len(a);
    if (l < 1e-12) return {0.0, 0.0, 0.0};
    double inv = 1.0 / l;
    return {a.x * inv, a.y * inv, a.z * inv};
}
inline Vec3d v3Lerp(const Vec3d& a, const Vec3d& b, double t) {
    return {a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t};
}

inline Quat quatIdentity() { return {0.0f, 0.0f, 0.0f, 1.0f}; }

inline Quat quatNormalize(const Quat& q) {
    double len = std::sqrt(
        static_cast<double>(q.x) * q.x +
        static_cast<double>(q.y) * q.y +
        static_cast<double>(q.z) * q.z +
        static_cast<double>(q.w) * q.w);
    if (len < 1e-12) return quatIdentity();
    double inv = 1.0 / len;
    return {
        static_cast<float>(q.x * inv),
        static_cast<float>(q.y * inv),
        static_cast<float>(q.z * inv),
        static_cast<float>(q.w * inv)
    };
}

inline Quat quatConjugate(const Quat& q) { return {-q.x, -q.y, -q.z, q.w}; }

inline Vec3 quatRotateVec3(const Quat& q, const Vec3& v) {
    float tx = 2.0f * (q.y * v.z - q.z * v.y);
    float ty = 2.0f * (q.z * v.x - q.x * v.z);
    float tz = 2.0f * (q.x * v.y - q.y * v.x);
    return {
        v.x + q.w * tx + (q.y * tz - q.z * ty),
        v.y + q.w * ty + (q.z * tx - q.x * tz),
        v.z + q.w * tz + (q.x * ty - q.y * tx)
    };
}

inline Vec3d quatRotateVec3d(const Quat& q, const Vec3d& v) {
    double qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    double tx = 2.0 * (qy * v.z - qz * v.y);
    double ty = 2.0 * (qz * v.x - qx * v.z);
    double tz = 2.0 * (qx * v.y - qy * v.x);
    return {
        v.x + qw * tx + (qy * tz - qz * ty),
        v.y + qw * ty + (qz * tx - qx * tz),
        v.z + qw * tz + (qx * ty - qy * tx)
    };
}

inline Quat quatFromEulerZYX(double roll, double pitch, double yaw) {
    double cr = std::cos(roll * 0.5), sr = std::sin(roll * 0.5);
    double cp = std::cos(pitch * 0.5), sp = std::sin(pitch * 0.5);
    double cy = std::cos(yaw * 0.5), sy = std::sin(yaw * 0.5);
    Quat q{
        static_cast<float>(sr * cp * cy - cr * sp * sy),
        static_cast<float>(cr * sp * cy + sr * cp * sy),
        static_cast<float>(cr * cp * sy - sr * sp * cy),
        static_cast<float>(cr * cp * cy + sr * sp * sy)
    };
    return quatNormalize(q);
}

inline Quat quatIntegrateWorldOmega(const Quat& q, const Vec3d& omega, double dt) {
    double halfDt = 0.5 * dt;
    double qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    double dqx = halfDt * (omega.x * qw + omega.y * qz - omega.z * qy);
    double dqy = halfDt * (omega.y * qw + omega.z * qx - omega.x * qz);
    double dqz = halfDt * (omega.z * qw + omega.x * qy - omega.y * qx);
    double dqw = halfDt * (-omega.x * qx - omega.y * qy - omega.z * qz);
    Quat out{
        static_cast<float>(qx + dqx),
        static_cast<float>(qy + dqy),
        static_cast<float>(qz + dqz),
        static_cast<float>(qw + dqw)
    };
    return quatNormalize(out);
}

inline Mat3 mat3FromQuat(const Quat& q) {
    double x2 = q.x + q.x, y2 = q.y + q.y, z2 = q.z + q.z;
    double xx = q.x * x2, xy = q.x * y2, xz = q.x * z2;
    double yy = q.y * y2, yz = q.y * z2, zz = q.z * z2;
    double wx = q.w * x2, wy = q.w * y2, wz = q.w * z2;
    Mat3 r;
    r.m[0] = static_cast<float>(1.0 - (yy + zz));
    r.m[1] = static_cast<float>(xy + wz);
    r.m[2] = static_cast<float>(xz - wy);
    r.m[3] = static_cast<float>(xy - wz);
    r.m[4] = static_cast<float>(1.0 - (xx + zz));
    r.m[5] = static_cast<float>(yz + wx);
    r.m[6] = static_cast<float>(xz + wy);
    r.m[7] = static_cast<float>(yz - wx);
    r.m[8] = static_cast<float>(1.0 - (xx + yy));
    return r;
}

inline Mat3 mat3Transpose(const Mat3& a) {
    Mat3 r;
    r.m[0] = a.m[0]; r.m[1] = a.m[3]; r.m[2] = a.m[6];
    r.m[3] = a.m[1]; r.m[4] = a.m[4]; r.m[5] = a.m[7];
    r.m[6] = a.m[2]; r.m[7] = a.m[5]; r.m[8] = a.m[8];
    return r;
}

inline Mat3 mat3Mul(const Mat3& a, const Mat3& b) {
    Mat3 out;
    for (int col = 0; col < 3; ++col) {
        double b0 = b.m[col * 3 + 0];
        double b1 = b.m[col * 3 + 1];
        double b2 = b.m[col * 3 + 2];
        out.m[col * 3 + 0] = static_cast<float>(a.m[0] * b0 + a.m[3] * b1 + a.m[6] * b2);
        out.m[col * 3 + 1] = static_cast<float>(a.m[1] * b0 + a.m[4] * b1 + a.m[7] * b2);
        out.m[col * 3 + 2] = static_cast<float>(a.m[2] * b0 + a.m[5] * b1 + a.m[8] * b2);
    }
    return out;
}

inline Vec3d mat3MulVec3d(const Mat3& m, const Vec3d& v) {
    return {
        m.m[0] * v.x + m.m[3] * v.y + m.m[6] * v.z,
        m.m[1] * v.x + m.m[4] * v.y + m.m[7] * v.z,
        m.m[2] * v.x + m.m[5] * v.y + m.m[8] * v.z
    };
}

inline int pad16(int n) { return (n + 15) & ~15; }

} // namespace windsim
