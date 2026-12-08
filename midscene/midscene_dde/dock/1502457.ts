/**
 * 用例 PMSID: 1502457
 * 用例标题: 【任务栏】【固定区域】【显示桌面区域】重启或注销后，保持不展示显示桌面区域
 * 生成时间: 2026-12-02
 * 用例编写人: UT002485（卢燕）
 */

const CASE_DIR = process.env.TESTCASE_DIR || '/home/uos/Desktop/midscene-uos-latest-x86_64/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

describe('1502457-【任务栏】【固定区域】【显示桌面区域】重启或注销后，保持不展示显示桌面区域', () => {
  let origShowDesktop = 'true';
  let modeChanged = false;

  beforeAll(async ({ system, uos }) => {
    const { enableDockAccessibility } = await import(`${CASE_DIR}midscene_dde/common/tray_sni_common.ts`);
    const { ensureEfficientMode, getShowDesktopCfg, setShowDesktopCfg, waitShowDesktopState } = await import(`${CASE_DIR}midscene_dde/common/dock_node_common.ts`);

    await enableDockAccessibility(system);
    modeChanged = await ensureEfficientMode(system);
    origShowDesktop = await getShowDesktopCfg(system);
    console.log(`原始 enableShowDesktop=${origShowDesktop}`);

    await setShowDesktopCfg(system, false);
    const ok = await waitShowDesktopState(system, false);
    assertTrue(ok, '前置条件：设置 enableShowDesktop=false 后，任务栏不应展示显示桌面按钮');
    await uos.showDesktop();
    await sleep(1000);
  });

  test('1502457-注销/重启后保持不展示显示桌面区域', async ({ system, agent, device, uos, env }) => {
    const C = await import(`${CASE_DIR}midscene_dde/common/remote-common.ts`);
    const { getShowDesktopCfg, waitShowDesktopState } = await import(`${CASE_DIR}midscene_dde/common/dock_node_common.ts`);

    // 步骤1：注销当前帐户后重新登录
    console.log('步骤1：注销当前帐户');
    await system.exec('dbus-send --session --print-reply --dest=org.deepin.dde.SessionManager1 /org/deepin/dde/SessionManager1 org.deepin.dde.SessionManager1.Logout 2>/dev/null || true');
    await sleep(3000);
    const exited = await C.waitForShellExit(system);
    console.log(`注销后 dde-shell 已退出=${exited}`);
    const logged = await C.loginGreeterToDesktop(system, env, true);
    assertTrue(logged, '注销后重新登录应回到桌面');
    await C.waitDesktopReady(system, { timeoutMs: 120000 });
    await C.ensureAtDesktop(agent, device, system, uos, env);
    await uos.showDesktop();
    await sleep(1500);

    assertTrue(await waitShowDesktopState(system, false), '步骤1：注销重新登录后，任务栏不应展示显示桌面按钮');
    assertTrue((await getShowDesktopCfg(system)) === 'false', '步骤1：注销重新登录后 enableShowDesktop 应保持 false');
    await agent.aiAssert('当前任务栏为高效模式，任务栏上显示网络、音量、通知、时间等元素，最右侧没有单独的显示桌面按钮');

    // 步骤2：重启设备后重新登录
    console.log('步骤2：重启设备并重新登录');
    await C.rebootAndPasswordLogin(agent, device, system, uos, env);
    await C.waitDesktopReady(system, { timeoutMs: 120000 });
    await C.ensureAtDesktop(agent, device, system, uos, env);
    await uos.showDesktop();
    await sleep(1500);

    assertTrue(await waitShowDesktopState(system, false), '步骤2：重启重新登录后，任务栏不应展示显示桌面按钮');
    assertTrue((await getShowDesktopCfg(system)) === 'false', '步骤2：重启重新登录后 enableShowDesktop 应保持 false');
    await agent.aiAssert('当前任务栏为高效模式，任务栏上显示网络、音量、通知、时间等元素，最右侧没有单独的显示桌面按钮');
  }, { timeout: 1800000, tags: ['1502457', 'level2', 'remote'] });

  afterAll(async ({ system, uos }) => {
    const { setShowDesktopCfg, waitShowDesktopState } = await import(`${CASE_DIR}midscene_dde/common/dock_node_common.ts`);
    const { enableDockAccessibility } = await import(`${CASE_DIR}midscene_dde/common/tray_sni_common.ts`);
    try {
      await enableDockAccessibility(system);
      await setShowDesktopCfg(system, origShowDesktop || 'true');
      await waitShowDesktopState(system, (origShowDesktop || 'true') === 'true');
      if (modeChanged) {
        await system.exec("gsettings set com.deepin.dde.dock display-mode 'fashion'");
        await system.exec('systemctl --user restart dde-shell@DDE.service');
        await sleep(14000);
      }
      await uos.showDesktop();
      console.log('afterAll：显示桌面配置与任务栏模式已恢复');
    } catch (e) {
      console.log(`afterAll 恢复失败（不影响用例判定）：${e.message}`);
    }
  });
});
