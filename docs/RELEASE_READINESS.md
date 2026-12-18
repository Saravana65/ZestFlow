# Phase 18A release decision

**Go for a controlled local hackathon demonstration. Hold public release.**

Mobile TypeScript, 234 tests, Expo Doctor and Android export passed. The integrated browser and engineering dashboard shared the same isolated orders. Combined backend regression has unresolved event-loop and fixture-mode failures. All cases passed in isolated groups. See [test report](END_TO_END_TEST_REPORT.md).

## Before building an APK

1. Use the integration branch's frontend-mobile directory. Keep Android package com.zestflow.campus.mobile, version 2.3.0 (23), EAS project 5c0881a8-f5a5-477b-a545-962a22ea173d and existing signing identity.
2. Supply a device-reachable, restricted HTTPS customer URL through EXPO_PUBLIC_ZESTFLOW_BACKEND_URL. The checkout server binds loopback. Do not publish the engineering listener or use the historical combined server for connected checkout.
3. Review dependency advisories and obtain build quota authorization. Use the existing preview profile and certificate. Verify SHA-1 35:FE:8F:84:FF:58:9B:06:E1:64:7C:2E:B6:03:62:21:FB:64:90:4C before distribution.
4. Verify Android WebView tiles, fallback, navigation, session persistence, restart recovery and network interruption on a device.

No APK generated, no signing key changed, no paid services enabled and no production deployment modified. Additional API expenditure ₹0.
