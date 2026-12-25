# Phase 18B integrated Android preview

The preview uses HTTPS and WSS on localhost port 8443 over an Android USB reverse tunnel. No separate hosted staging resource was available. This is a laptop-assisted demo. It does not reach a public customer backend. The phone needs internet for map tiles. Do not forward the dashboard port.

## Start or resume the demo

1. On the original laptop keep the private TLS directory outside Git and the build archive. The app trusts the included public test CA for localhost only. Do not install a system certificate. Keep the original staging key and certificate together on this machine. Replacing the CA requires another preview. The simulator and SQLite database belong to this staging instance.
2. If the staging server is stopped, from ZestFlow-Unified run the PowerShell block below. The isolated runtime is the copy used in testing. For a new runtime use the integration backend with its Python requirements, separate empty data directory and the matching private files. Never point it at production.
3. Enable USB debugging on a test phone. Attach it with a data cable, unlock it and authorize this laptop. In another PowerShell window run the installation block from ZestFlow-Unified. It validates staging TLS, sets up the reverse tunnel, checks the file against the adjacent checksum and uses an in-place Android update. On subsequent connections run the helper without the APK argument.
4. Open Settings in ZestFlow, select Connected Mode, tap Reconnect and Open connected restaurants. Use demo payments only. For cancellation choose a 90-minute simulation target and cancel before the kitchen fires. For pooling submit compatible immediate orders close together. Assignment is automatic. Track to delivery, review the restaurant and check Orders.
5. After recording, remove the tunnel with the last command, disconnect and disable USB debugging. The mobile session lasts seven days. Restarting the simulator leaves last observed receipts in SQLite but cannot resume in-memory dispatch.

### Start staging if stopped

```powershell
$env:ZESTFLOW_USB_TLS = (Resolve-Path ../phase18b-private-v2).Path
$env:OFFLINE_DEMO_MODE = "true"
$env:DEVELOPMENT_ORIGINS = "http://localhost:8081"
Set-Location ../phase18b-runtime/backend
python local_checkout.py
```

### Connect and install

```powershell
./scripts/Connect-Preview.ps1 -Apk ../ZestFlow-Mobile/releases/ZestFlow-2.3/ZestFlow-2.3-Integrated.apk
```

### Disconnect

```powershell
& "$env:LOCALAPPDATA/Android/Sdk/platform-tools/adb.exe" reverse --remove tcp:8443
```

## Phase 18A findings and evidence

- All 43 original HTTP path definitions compare equal. Only customer Cart, Quote and Receipt schemas changed among existing models. Added session-scoped restaurant review and WebSocket. Legacy engineering APIs and the frontend, engine and algorithms remain unchanged.
- TestClient checks include invalid carts, foreign sessions, replay, pending recovery, owner-only streams, schedule, cancellation and review restrictions. Backend passed 165 + 4 + 1 in separate processes for the Phase 18A event-loop and AI fixture constraints. Warnings persist. Final checkout rerun passed 23 cases.
- Mobile TypeScript, 235 Jest tests in 42 suites and 20 Expo Doctor checks passed. Android JS export passed both before and after the scheduled response mapping fix. Local Windows prebuild stalled during package rename. A disposable run with normalized Windows glob separators produced the manifest, network XML and matching public certificate. No dependency changes were shipped.
- The original dashboard type check passed. Timing-sensitive dashboard tests exceeded their timeouts under concurrent load. The final single-worker run passed all 88 in 15 files with a 30-second timeout. Browser order ORD_fa94740fa3b23cfd112a69f9 appeared in Simulation Lab and streamed kitchen, waiting, rider and delivered states to mobile web. Review submission and history passed. Browser scheduled cancellation passed on ORD_0999dd23033a1ba8680ff8d0 after fixing quote timing validation.
- Strict TLS and native-style bearer authentication passed over HTTPS and WSS with a replayed scheduled order and cancellation frame. Global orders were denied. ORD_d453336f24aa9a305f99c9a2 and ORD_169d623676ed24de33948676 both reported pooling, rider coordinates during delivery, then delivery without coordinates.
- No guaranteed pool, discounts, connected customizations, paid transactions, road geometry or real rider GPS. Immediate cancellation is prohibited by the original engine. Verified restaurant ratings may be insufficient for a Pulse score. The connected checkout uses the existing single-ticket simulator for a multi-item cart. No physical device attached. Android WebView tiles, live USB transport, background recovery and upgrade still require device testing. Phase 18A dependency advisories remain open.
- EAS account usage before submission showed 1 of 15 Android builds used. One preview submitted with frozen existing credentials and the original project. Build record https://expo.dev/accounts/saravana65/projects/zestflow-mobile/builds/4b4dcec7-aa61-4500-907b-85be5823ef86

## Verified release

[Download the preview APK](https://expo.dev/artifacts/eas/JO4khi5ABR2b45yWhkJf3Bf5YAkKIFlMMxVzRDwN5M0.apk). Save as ZestFlow-2.3-Integrated.apk.

- 110,632,432 bytes. SHA-256 890456253a190cbae8122d32e5c0310a76f018991fdf34bcf7abaedbd4e5f5c6. Full and segmented downloads matched. CRC passed on all 1,440 entries.
- Android com.zestflow.campus.mobile 2.3.0 (24), minimum API 24, target 36. APK Signature Scheme v2 verified. Signer SHA-1 35FE8F84FF589B06E1647C2EB6036221FB64904C and SHA-256 30CA50EDF2D49FD72B01836AC220D78F83F80EDFF2128C04C6EDD9553D398967 match EAS.
- Inspected compiled manifest and resources. Cleartext disabled, USB CA scoped to localhost. Bundled public CA bytes and HTTPS URL verified. The staging certificate expires in December 2027.
- Earlier 2.1 preview checksum unchanged. No production merge or deployment. No additional expenditure.
