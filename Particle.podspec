require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "Particle"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = package["license"]
  s.authors      = package["author"]

  s.platforms    = { :ios => min_ios_version_supported, :visionos => 1.0 }
  s.source       = { :git => "https://github.com/joncodeofficial/react-native-particle.git", :tag => "#{s.version}" }

  s.source_files = [
    "cpp/*.{hpp,cpp}",
    "cpp/engine/*.{hpp,cpp}",
    "cpp/math/*.hpp",
  ]

  # Before Nitro's files, which add their own settings to these.
  s.pod_target_xcconfig = {
    'OTHER_CPLUSPLUSFLAGS' => '-O3'
  }

  load 'nitrogen/generated/ios/Particle+autolinking.rb'
  add_nitrogen_files(s)

  s.dependency 'React-jsi'
  s.dependency 'React-callinvoker'
  install_modules_dependencies(s)
end
