# The engine by itself, for its tests and its bench: the app builds it from android/CMakeLists.txt and the podspec.
cmake_minimum_required(VERSION 3.16)
project(particle_engine CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(NOT CMAKE_BUILD_TYPE)
  set(CMAKE_BUILD_TYPE Release)
endif()
find_package(Threads REQUIRED)
file(GLOB ENGINE engine/*.cpp)

enable_testing()
# Twice: with SIMD and with the plain loops that must do the same.
foreach(kind simd plain)
  add_executable(tests_${kind} tests/tests.cpp ${ENGINE})
  target_include_directories(tests_${kind} PRIVATE engine)
  target_compile_options(tests_${kind} PRIVATE -Wall -Wextra)
  target_link_libraries(tests_${kind} PRIVATE Threads::Threads)
  add_test(NAME ${kind} COMMAND tests_${kind})
endforeach()
target_compile_definitions(tests_plain PRIVATE PARTICLE_NO_SIMD)

# On a phone: build it with the NDK's toolchain, push it to /data/local/tmp and run it with adb shell.
add_executable(bench bench/bench.cpp ${ENGINE})
target_include_directories(bench PRIVATE engine)
target_link_libraries(bench PRIVATE Threads::Threads)
