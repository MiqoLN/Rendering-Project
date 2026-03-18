#include <iostream>
#include <memory>
#include "hittable_list.h"
#include "sphere.h"
#include "material.h"
#include "camera.h"
#include "random_utils.h"

int main() {
    hittable_list world;

    // Ground
    auto ground = std::make_shared<lambertian>(color(0.5, 0.5, 0.5));
    world.add(std::make_shared<sphere>(point3(0,-1000,0), 1000.0, ground));

    // Random small spheres
    for (int a = -11; a < 11; ++a) {
        for (int b = -11; b < 11; ++b) {
            double choose = random_double();
            point3 center(a + 0.9*random_double(), 0.2, b + 0.9*random_double());
            if ((center - point3(4,0.2,0)).length() <= 0.9) continue;

            std::shared_ptr<material> mat;
            if (choose < 0.7) {
                color albedo(random_double()*random_double(),
                             random_double()*random_double(),
                             random_double()*random_double());
                mat = std::make_shared<lambertian>(albedo);
            } else if (choose < 0.9) {
                color albedo(random_double(0.5,1), random_double(0.5,1), random_double(0.5,1));
                double fuzz = random_double(0.0, 0.5);
                mat = std::make_shared<metal>(albedo, fuzz);
            } else {
                mat = std::make_shared<dielectric>(1.5);
            }
            world.add(std::make_shared<sphere>(center, 0.2, mat));
        }
    }

    // Three big spheres
    auto glass = std::make_shared<dielectric>(1.5);
    auto lam   = std::make_shared<lambertian>(color(0.4, 0.2, 0.1));
    auto met   = std::make_shared<metal>(color(0.7, 0.6, 0.5), 0.0);

    world.add(std::make_shared<sphere>(point3(0,1,0),   1.0, glass));
    world.add(std::make_shared<sphere>(point3(-4,1,0),  1.0, lam));
    world.add(std::make_shared<sphere>(point3(4,1,0),   1.0, met));

    camera cam;
    cam.aspect_ratio = 3.0/2.0;
    cam.image_width = 600;
    cam.samples_per_pixel = 100;
    cam.max_depth = 25;

    cam.lookfrom = point3(13,2,3);
    cam.lookat   = point3(0,0,0);
    cam.vup      = vec3(0,1,0);
    cam.vfov     = 20.0;

    cam.focus_dist = 10.0;
    cam.defocus_angle = 0.1;

    cam.render(world);
}