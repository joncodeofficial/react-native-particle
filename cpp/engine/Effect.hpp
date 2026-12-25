#pragma once

#include <vector>

#include "../math/Vec3.hpp"

namespace particle {

struct Range {
  float min = 0, max = 0;
};

// Where a particle is born, round the emitter. Disc and Ring lie on `plane`.
enum class Shape { Point, Box, Disc, Ring, Ball, Shell };
enum class Plane { XY, XZ, YZ };

// A value along the life, `at` from 0 (born) to 1 (dead).
struct SizeStop {
  float at, scale;
};
struct ColorStop {
  float at, r, g, b, a;  // 0..1
};

// Everything that is the same for all the particles of a system. The units are the renderer's: pixels, metres...
struct Effect {
  bool flat = true;  // 2D: born, thrown and moved on XY
  Shape shape = Shape::Point;
  Plane plane = Plane::XY;
  float radius = 0;
  Vec3 box;  // its whole width, height and depth

  Range life{1, 1};  // seconds
  Range velocityX, velocityY, velocityZ;
  Range speed;  // away from the emitter, on top of the velocity
  Vec3 gravity;
  float drag = 0;  // share of the speed lost a second (exponential)
  Vec3 turbulence;  // a push each frame at random, up to this acceleration

  Range size{1, 1};
  std::vector<SizeStop> sizeOverLife;  // empty: 1 all along
  std::vector<ColorStop> colorOverLife;  // empty: white
  std::vector<ColorStop> tints;  // each particle takes one, times its colour (`at` unused); empty: none

  Range rotation, spin;  // radians, radians a second
  float stretch = 0;  // drawn along its way, longer by what it travels in these seconds; instead of its rotation
};

}  // namespace particle
