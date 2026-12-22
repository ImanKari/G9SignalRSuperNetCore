# @g9tm/signalr-supernetcore-lynx for iOS. Linked into a host by Lynx Autolink (CocoaPods) from node_modules; the host
# registers the module on its LynxConfig: [config registerModule:G9SignalRLynxModule.class].
Pod::Spec.new do |s|
  s.name = 'g9tm-signalr-lynx'
  s.version = '2.13.1'
  s.summary = 'G9SignalRLynxModule: a binary WebSocket (NSURLSessionWebSocketTask) and file access for the G9SignalRSuperNetCore Lynx client.'
  s.homepage = 'https://github.com/ImanKari/G9SignalRSuperNetCore'
  s.license = { :type => 'MIT' }
  s.author = 'Iman Kari (G9TM)'
  s.platform = :ios, '15.0'
  s.source = { :path => '.' }
  s.source_files = 'src/**/*.{h,m}'
  # Keep src/'s folders in the public headers: G9SignalRLynxModule.h imports "generated/G9SignalRLynxModuleSpec.h", which a flattened
  # Pods/Headers/Public cannot resolve from the host app (found building an iOS host on macOS, 2026-10-06).
  s.header_mappings_dir = 'src'
  s.frameworks = 'Foundation'
  s.requires_arc = true
  # The Lynx 4.2 and 4.3 lines (all this pod uses of Lynx is LynxModule.h, the same file in 4.2.0 and 4.3.0), the -dev engines included (Trace and Recorder live only there; lynx-family/Specs pins
  # every Lynx pod to one exact version, so a host that builds on 4.2.0-dev must find this pod willing too).
  s.dependency 'Lynx', '>= 4.2.0-dev', '< 4.4'
end
