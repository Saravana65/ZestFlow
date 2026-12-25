const { withAndroidManifest, withDangerousMod } = require("expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");

module.exports = function usb(config) {
  config = withAndroidManifest(config, (mod) => {
    mod.modResults.manifest.application[0].$["android:networkSecurityConfig"] =
      "@xml/zestflow_network";
    return mod;
  });
  return withDangerousMod(config, ["android", async (mod) => {
    const res = path.join(mod.modRequest.platformProjectRoot, "app/src/main/res");
    for (const dir of ["raw", "xml"]) {
      fs.mkdirSync(path.join(res, dir), { recursive: true });
    }
    fs.copyFileSync(path.join(__dirname, "usb_ca.pem"), path.join(res, "raw/usb_ca.pem"));
    fs.writeFileSync(path.join(res, "xml/zestflow_network.xml"), `<network-security-config>
  <base-config cleartextTrafficPermitted="false">
    <trust-anchors><certificates src="system" /></trust-anchors>
  </base-config>
  <domain-config cleartextTrafficPermitted="false">
    <domain includeSubdomains="false">localhost</domain>
    <trust-anchors><certificates src="@raw/usb_ca" /></trust-anchors>
  </domain-config>
</network-security-config>`);
    return mod;
  }]);
};
