function requireMethod(target, name) {
  if (!target || typeof target[name] !== "function") {
    throw new Error(`account adapter 缺少方法: ${name}`);
  }
}

export async function runAppleAccountLogin({ adapter, twoFa, creds }) {
  if (!creds?.appleId || !creds?.password) {
    throw new Error("缺少 Apple ID 或密码");
  }

  for (const method of [
    "openSignIn",
    "fillEmail",
    "submitEmail",
    "ensureRememberAccount",
    "fillPassword",
    "submitPassword",
    "waitFor2FAInput",
    "fill2FACode",
    "trustBrowserIfNeeded",
    "assertSession",
  ]) {
    requireMethod(adapter, method);
  }
  requireMethod(twoFa, "waitForCode");

  await adapter.openSignIn();
  await adapter.fillEmail(creds.appleId);
  await adapter.submitEmail();
  await adapter.ensureRememberAccount();
  await adapter.fillPassword(creds.password);
  await adapter.submitPassword();

  await adapter.waitFor2FAInput();
  const code = await twoFa.waitForCode();
  await adapter.fill2FACode(code);

  await adapter.trustBrowserIfNeeded();
  const session = await adapter.assertSession();
  return { signedIn: session?.signedIn === true, twoFaMethod: "popup" };
}
