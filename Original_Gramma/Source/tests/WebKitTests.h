// Included only by the isolated test app. Runs JS test steps against live WebKit.
- (void)webView:(WKWebView *)webView didFailProvisionalNavigation:(WKNavigation *)n withError:(NSError *)e { NSLog(@"Navigation failed %@", e); exit(3); }
- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation {
    NSString *path = NSProcessInfo.processInfo.environment[@"GRAMMA_STEPS"] ?: @"Source/tests/steps.js";
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--restore-test"]) {
        path = @"Source/tests/restore.js";
    }
    NSString *steps = [NSString stringWithContentsOfFile:path encoding:NSUTF8StringEncoding error:nil];
    if (!steps) { NSLog(@"Missing test file"); exit(4); }
    [self step:[steps componentsSeparatedByString:@"\n// NEXT\n"] index:0];
}
- (void)step:(NSArray<NSString *> *)steps index:(NSUInteger)i {
    if (i == steps.count) { NSLog(@"WebKit test complete"); [NSApp terminate:nil]; return; }
    [self.view evaluateJavaScript:steps[i] completionHandler:^(id reply, NSError *err) {
        if (err) { NSLog(@"Step %lu failed: %@", (unsigned long)i, err); exit(1); }
        NSLog(@"Step %lu: %@", (unsigned long)i, reply);
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 200*NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
            if (![reply isKindOfClass:NSString.class] || ![reply hasPrefix:@"capture-"]) {
                [self step:steps index:i+1]; return;
            }
            WKSnapshotConfiguration *cfg = [WKSnapshotConfiguration new];
            cfg.snapshotWidth = @(self.view.frame.size.width);
            [self.view takeSnapshotWithConfiguration:cfg completionHandler:^(NSImage *image, NSError *error) {
                if (error) { NSLog(@"Snapshot: %@", error); exit(5); }
                NSBitmapImageRep *rep = [NSBitmapImageRep imageRepWithData:image.TIFFRepresentation];
                NSData *png = [rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
                [png writeToFile:[NSString stringWithFormat:@"tmp/%@.png",reply] atomically:YES];
                [self step:steps index:i+1];
            }];
        });
    }];
}
