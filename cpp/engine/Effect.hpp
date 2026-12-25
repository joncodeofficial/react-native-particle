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

// Acts on every particle nearer than `radius` (0: on all), less the farther it is.
struct Force {
  Vec3 position;
  float pull = 0;  // acceleration towards it; negative, away
  float swirl = 0;  // acceleration round `axis`
  Vec3 axis{0, 0, 1};
  float radius = 0;
  float absorb = 0;  // those that come this near die
  bool line = false;  // from the whole line of `axis`, not only from `position`
};

// A flat ground, seen from the side `normal` looks to. Particles only know of it: nothing else is in their way.
struct Ground {
  Vec3 position;  // its middle
  Vec3 normal{0, 1, 0};
  Vec3 along{0, 0, 1};  // where its length goes
  float width = 0, length = 0;  // 0: endless
  float bounce = 0;  // share of the speed against it they come back with
  float friction = 0;  // how much it brakes them, for how hard they touch it; over a slope's tangent, they stop
  bool kills = false;  // they die as they touch it
};

// Currents that change little by little from place to place and with time.
struct Flow {
  float strength = 0;  // acceleration
  float size = 1;  // how far apart two whirls are
  float speed = 0;  // times a second it goes through all its changes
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
  bool tumble = false;  // rotation and spin go round an axis in 3D, instead of facing the camera
  Vec3 axis;  // that one; 0, 0, 0: each its own at random
  float glide = 0;  // with tumble, how much less drag brakes them edge-on than face-on, from 0 to 1
  int variants = 1;  // pictures to choose from: each particle takes one

  std::vector<Force> forces;
  std::vector<Ground> grounds;
  Flow flow;
  bool sorted = false;  // with a camera, the far ones first
};

}  // namespace particle
