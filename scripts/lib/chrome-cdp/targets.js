export async function listTargets(client) {
  const result = await client.send("Target.getTargets");
  return result.targetInfos ?? [];
}

export async function listPageTargets(client) {
  const targets = await listTargets(client);
  return targets.filter((target) => target.type === "page");
}

export async function attachToPageTarget(client, urlHint = null) {
  const pages = await listPageTargets(client);
  const page = pages.find((target) => {
    if (!urlHint) return true;
    if (urlHint instanceof RegExp) return urlHint.test(target.url ?? "");
    return String(target.url ?? "").includes(String(urlHint));
  }) ?? pages[0];

  if (!page) throw new Error("未找到 Chrome page target");

  const attached = await client.send("Target.attachToTarget", {
    targetId: page.targetId,
    flatten: true,
  });

  return {
    targetId: page.targetId,
    sessionId: attached.sessionId,
    url: page.url ?? "",
  };
}

export async function createPageTarget(client, url = "about:blank") {
  const result = await client.send("Target.createTarget", { url });
  if (!result.targetId) throw new Error("Chrome Target.createTarget 未返回 targetId");
  return result.targetId;
}
