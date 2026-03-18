#ifndef COLOR_H
#define COLOR_H

#include <iostream>
#include <algorithm>
#include <cmath>
#include "vec3.h"

// Gamma-correct (gamma=2.0) averaged color.
inline void write_color(std::ostream& out, color pixel_color, int samples_per_pixel) {
    const double scale = 1.0 / samples_per_pixel;

    double r = std::sqrt(pixel_color.x() * scale);
    double g = std::sqrt(pixel_color.y() * scale);
    double b = std::sqrt(pixel_color.z() * scale);

    r = std::clamp(r, 0.0, 0.999);
    g = std::clamp(g, 0.0, 0.999);
    b = std::clamp(b, 0.0, 0.999);

    out << static_cast<int>(256 * r) << ' '
        << static_cast<int>(256 * g) << ' '
        << static_cast<int>(256 * b) << '\n';
}

#endif // COLOR_H