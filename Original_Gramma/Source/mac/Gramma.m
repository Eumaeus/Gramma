#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>

static NSString *const stateKey = @"GrammaStudyV1";
@interface Gramma : NSObject <NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate>
@property(nonatomic, strong) NSWindow *window;
@property(nonatomic, strong) WKWebView *view;
@property(nonatomic, strong) NSURL *page;
@end

@implementation Gramma
- (NSMenu *)menu:(NSString *)title {
    NSMenuItem *item = [NSApp.mainMenu addItemWithTitle:title action:NULL keyEquivalent:@""];
    item.submenu = [[NSMenu alloc] initWithTitle:title];
    return item.submenu;
}
- (void)makeMenus {
    NSApp.mainMenu = [NSMenu new];
    NSMenu *app = [self menu:@"Gramma"];
    [app addItemWithTitle:@"About Gramma" action:@selector(orderFrontStandardAboutPanel:) keyEquivalent:@""];
    [app addItem:[NSMenuItem separatorItem]];
    [app addItemWithTitle:@"Hide Gramma" action:@selector(hide:) keyEquivalent:@"h"];
    [app addItemWithTitle:@"Hide Others" action:@selector(hideOtherApplications:) keyEquivalent:@"h"].keyEquivalentModifierMask = NSEventModifierFlagCommand | NSEventModifierFlagOption;
    [app addItemWithTitle:@"Show All" action:@selector(unhideAllApplications:) keyEquivalent:@""];
    [app addItem:[NSMenuItem separatorItem]];
    [app addItemWithTitle:@"Quit Gramma" action:@selector(terminate:) keyEquivalent:@"q"];
    NSMenu *edit = [self menu:@"Edit"];
    [edit addItemWithTitle:@"Undo" action:@selector(undo:) keyEquivalent:@"z"];
    [edit addItemWithTitle:@"Redo" action:@selector(redo:) keyEquivalent:@"Z"];
    [edit addItem:[NSMenuItem separatorItem]];
    [edit addItemWithTitle:@"Cut" action:@selector(cut:) keyEquivalent:@"x"];
    [edit addItemWithTitle:@"Copy" action:@selector(copy:) keyEquivalent:@"c"];
    [edit addItemWithTitle:@"Paste" action:@selector(paste:) keyEquivalent:@"v"];
    [edit addItemWithTitle:@"Select All" action:@selector(selectAll:) keyEquivalent:@"a"];
    NSMenu *view = [self menu:@"View"];
    [view addItemWithTitle:@"Larger Text" action:@selector(larger:) keyEquivalent:@"="].target = self;
    [view addItemWithTitle:@"Smaller Text" action:@selector(smaller:) keyEquivalent:@"-"].target = self;
    [view addItemWithTitle:@"Actual Size" action:@selector(actual:) keyEquivalent:@"0"].target = self;
    [view addItem:[NSMenuItem separatorItem]];
    [view addItemWithTitle:@"Enter Full Screen" action:@selector(toggleFullScreen:) keyEquivalent:@"f"].keyEquivalentModifierMask = NSEventModifierFlagControl | NSEventModifierFlagCommand;
    NSMenu *win = [self menu:@"Window"];
    [win addItemWithTitle:@"Minimize" action:@selector(performMiniaturize:) keyEquivalent:@"m"];
    [win addItemWithTitle:@"Zoom" action:@selector(performZoom:) keyEquivalent:@""];
    [win addItemWithTitle:@"Close" action:@selector(performClose:) keyEquivalent:@"w"];
    NSApp.windowsMenu = win;
    NSMenu *help = [self menu:@"Help"];
    [help addItemWithTitle:@"Gramma Help" action:@selector(help:) keyEquivalent:@"?"].target = self;
    [help addItemWithTitle:@"Greek Keyboard" action:@selector(keys:) keyEquivalent:@"k"].target = self;
}
- (void)run:(NSString *)script { [self.view evaluateJavaScript:script completionHandler:nil]; }
- (void)help:(id)sender { [self run:@"showHelp()"]; }
- (void)keys:(id)sender { [self run:@"showKeys()"]; }
- (void)larger:(id)sender { [self run:@"resizeText(1)"]; }
- (void)smaller:(id)sender { [self run:@"resizeText(-1)"]; }
- (void)actual:(id)sender { [self run:@"resizeText(0)"]; }
- (void)loadStudyPage {
    WKUserContentController *controller = self.view.configuration.userContentController;
    [controller removeAllUserScripts];
    NSString *saved = [NSUserDefaults.standardUserDefaults stringForKey:stateKey] ?: @"";
#ifdef GRAMMA_TEST
    saved = [NSUserDefaults.standardUserDefaults stringForKey:@"TestOnly"] ?: @"";
#endif
    NSData *data = [NSJSONSerialization dataWithJSONObject:@[saved] options:0 error:nil];
    NSString *json = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
    NSString *script = [NSString stringWithFormat:@"window.nativeState = %@[0];", json];
    [controller addUserScript:[[WKUserScript alloc] initWithSource:script injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
    [self.view loadFileURL:self.page allowingReadAccessToURL:self.page];
}
- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    [self makeMenus];
    NSRect screen = NSScreen.mainScreen.visibleFrame;
    NSRect frame = NSMakeRect(0, 0, MIN(1100, NSWidth(screen)-32), MIN(755, NSHeight(screen)-50));
    NSWindowStyleMask mask = NSWindowStyleMaskTitled | NSWindowStyleMaskResizable | NSWindowStyleMaskClosable | NSWindowStyleMaskMiniaturizable;
    self.window = [[NSWindow alloc] initWithContentRect:frame styleMask:mask backing:NSBackingStoreBuffered defer:NO];
    self.window.title = @"Gramma";
    self.window.releasedWhenClosed = NO;
    self.window.contentMinSize = NSMakeSize(670, 480);
    [self.window center];
#ifndef GRAMMA_TEST
    [self.window setFrameAutosaveName:@"StudyWindow"];
#endif
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    config.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
    config.preferences.javaScriptCanOpenWindowsAutomatically = NO;
    [config.userContentController addScriptMessageHandler:self name:@"store"];
    self.view = [[WKWebView alloc] initWithFrame:frame configuration:config];
    self.view.navigationDelegate = self;
    self.window.contentView = self.view;
    self.page = [NSBundle.mainBundle URLForResource:@"Gramma" withExtension:@"html"];
    [self loadStudyPage];
#ifndef GRAMMA_TEST
    [self.window makeKeyAndOrderFront:nil];
    [self.window makeFirstResponder:self.view];
    [NSApp activateIgnoringOtherApps:YES];
#else
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 40*NSEC_PER_SEC), dispatch_get_main_queue(), ^{ NSLog(@"Test timed out"); exit(2); });
#endif
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
    if (!message.frameInfo.isMainFrame || ![message.body isKindOfClass:NSString.class]) return;
#ifdef GRAMMA_TEST
    [NSUserDefaults.standardUserDefaults setObject:message.body forKey:@"TestOnly"];
#else
    [NSUserDefaults.standardUserDefaults setObject:message.body forKey:stateKey];
#endif
}
- (void)webView:(WKWebView *)view decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))decision {
    NSURL *url = action.request.URL;
    BOOL allow = action.targetFrame.isMainFrame && url.isFileURL && [url.path isEqualToString:self.page.path];
    decision(allow ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)view { [self loadStudyPage]; }
- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)app { return YES; }
#ifdef GRAMMA_TEST
#include "../tests/WebKitTests.h"
#endif
@end

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        [NSApplication sharedApplication];
        Gramma *app = [Gramma new];
        NSApp.delegate = app;
#ifdef GRAMMA_TEST
        [NSApp setActivationPolicy:NSApplicationActivationPolicyAccessory];
        if (![NSProcessInfo.processInfo.arguments containsObject:@"--restore-test"]) {
            [NSUserDefaults.standardUserDefaults removeObjectForKey:@"TestOnly"];
        }
#else
        [NSApp setActivationPolicy:NSApplicationActivationPolicyRegular];
#endif
        [NSApp run];
    }
    return 0;
}
