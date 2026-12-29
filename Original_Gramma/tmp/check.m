#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
int main(void){ @autoreleasepool{NSLog(@"%@: %@",[NSProcessInfo processInfo].operatingSystemVersionString, [WKWebView class]);} }
