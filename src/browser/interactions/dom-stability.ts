export async function waitForDomStability({ root, quietMs = 80, timeoutMs = 1_500 }: { root: Node; quietMs?: number; timeoutMs?: number }): Promise<void> {
  await new Promise<void>((resolve) => {
    let quietTimer: ReturnType<typeof setTimeout>;
    const finish = () => { clearTimeout(quietTimer); clearTimeout(timeoutTimer); observer.disconnect(); resolve(); };
    const schedule = () => { clearTimeout(quietTimer); quietTimer = setTimeout(finish, quietMs); };
    const observer = new MutationObserver(schedule);
    const timeoutTimer = setTimeout(finish, timeoutMs);
    observer.observe(root, { childList: true, subtree: true, attributes: true });
    schedule();
  });
}
