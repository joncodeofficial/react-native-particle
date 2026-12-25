project(Particle)
cmake_minimum_required(VERSION 3.9.0)

set (PACKAGE_NAME Particle)
set (CMAKE_VERBOSE_MAKEFILE ON)
set (CMAKE_CXX_STANDARD 20)

# Define C++ library and add all sources
add_library(${PACKAGE_NAME} SHARED
	src/main/cpp/cpp-adapter.cpp
	../cpp/HybridParticleFactory.cpp
	../cpp/HybridParticleSystem.cpp
	../cpp/engine/Motion.cpp
	../cpp/engine/Output.cpp
	../cpp/engine/ParticleSystem.cpp
	../cpp/engine/ThreadPool.cpp
)

# Add Nitrogen specs :)
include(${CMAKE_SOURCE_DIR}/../nitrogen/generated/android/Particle+autolinking.cmake)

# Set up local includes
include_directories(
        "src/main/cpp"
        "../cpp"
)

find_library(LOG_LIB log)

# Also in debug builds. Not -ffast-math: it undoes the order the sines need.
target_compile_options(${PACKAGE_NAME} PRIVATE -O3)

# Link all libraries together
target_link_libraries(
        ${PACKAGE_NAME}
        ${LOG_LIB}
        android                                   # <-- Android core
)
