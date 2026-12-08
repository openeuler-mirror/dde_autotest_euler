/**
 * 用例 PMSID: 1502459
 * 用例标题: 【任务栏】【固定区域】【显示桌面区域】切换账户后，显示桌面区域配置互不影响
 * 生成时间: 2026-12-02
 * 用例编写人: UT002485（卢燕）
 */

const CASE_DIR = process.env.TESTCASE_DIR || '/home/uos/Desktop/midscene-uos-latest-x86_64/';
// 会话治理公共方法（账户切换、X 放行、注销/重启登录）
const R = require(`${CASE_DIR}midscene_dde/common/remote-common.ts`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const USER_A = 'uos';
const USER_B = 'testuser';
const PWD_B = 'test1234';
// 临时自动登录配置：本机 greeter 不展示第二个用户，无法在登录界面切换账户
const AUTOLOGIN_CONF = R.AUTOLOGIN_CONF_PATH;

describe('1502459-【任务栏】【固定区域】【显示桌面区域】切换账户后，显示桌面区域配置互不影响', () => {
  let origShowDesktop = 'true';
  let modeChanged = false;
  let aPassword = '1';

  /** 当前 system.exec 实际执行用户（注销后为 lightdm，登录后为会话用户） */
  const currentUser = (system) => R.currentExecUser(system);

  /** 放行本地 X 连接 */
  const allowLocalX = (system) => R.allowLocalX(system);

  /** 按执行用户选择 sudo 密码后切换账户（lightdm 自动登录） */
  const switchUser = (system, target) =>
    R.switchLoginUser(system, target, { passwords: { [USER_A]: aPassword, [USER_B]: PWD_B } });

  beforeAll(async ({ system, uos, env }) => {
    aPassword = (env && env.testPassword) || process.env.TEST_PASSWORD || '1';
    const { enableDockAccessibility } = await import(`${CASE_DIR}midscene_dde/common/tray_sni_common.ts`);
    const { ensureEfficientMode, getShowDesktopCfg, setShowDesktopCfg, waitShowDesktopState } = await import(`${CASE_DIR}midscene_dde/common/dock_node_common.ts`);

    // 确保处于用户A（停在登录界面先用通用登录恢复；上次运行残留自动登录到B则切回）
    let who = await currentUser(system);
    if (who === 'lightdm' || !who) {
      const C = await import(`${CASE_DIR}midscene_dde/common/remote-common.ts`);
      await C.loginGreeterToDesktop(system, env, true);
      who = await currentUser(system);
    }
    if (who !== USER_A) {
      await switchUser(system, USER_A);
    }
    await allowLocalX(system);
    await uos.showDesktop();
    await enableDockAccessibility(system);
    modeChanged = await ensureEfficientMode(system);
    origShowDesktop = await getShowDesktopCfg(system);
    console.log(`用户A原始 enableShowDesktop=${origShowDesktop}`);

    // 用户A：关闭显示桌面区域并确认任务栏不展示
    await setShowDesktopCfg(system, false);
    assertTrue(await waitShowDesktopState(system, false), '前置条件：用户A关闭显示桌面区域后，任务栏不应展示显示桌面按钮');

    // 用户B：确保存在并重置为固定测试密码
    await system.exec(`echo '${aPassword}' | sudo -S useradd -m ${USER_B} -s /usr/bin/bash 2>/dev/null || true`);
    await system.exec(`echo '${aPassword}' | sudo -S su -c 'echo "${USER_B}:${PWD_B}" | chpasswd'`);
    // 切换到B后还要以B的身份切回A，需临时具备 sudo 权限（新会话登录时才生效）
    await system.exec(`echo '${aPassword}' | sudo -S usermod -aG sudo ${USER_B} 2>/dev/null || true`);
    const pw = await system.exec(`echo '${aPassword}' | sudo -S getent shadow ${USER_B} | cut -d: -f2`);
    assertTrue(String((pw && pw.stdout) || '').trim().length > 0, '前置条件：用户B密码设置失败');
  });

  test('1502459-切换账户后显示桌面区域配置互不影响', async ({ system, agent }) => {
    const { getShowDesktopCfg, waitShowDesktopState } = await import(`${CASE_DIR}midscene_dde/common/dock_node_common.ts`);

    // 步骤1：切换到用户B（B 未设置该配置，应为默认开启）
    console.log('步骤1：切换到用户B并检查配置');
    assertTrue(await switchUser(system, USER_B), '步骤1：切换到用户B后应拉起桌面会话');
    await sleep(4000);

    // 新账户首次登录：无障碍默认关闭且 dde-shell 可能未加载完，需开启后重启任务栏再断言
    await system.exec('gsettings set org.gnome.desktop.interface toolkit-accessibility true 2>/dev/null || true');
    await system.exec('systemctl --user restart dde-shell@DDE.service 2>/dev/null || true');
    await sleep(15000);

    const cfgB = await getShowDesktopCfg(system);
    console.log(`用户B enableShowDesktop=${cfgB}`);
    assertTrue(cfgB === 'true', `步骤1：用户B未设置该配置时 enableShowDesktop 应为默认 true（实际 ${cfgB}）`);
    assertTrue(await waitShowDesktopState(system, true), '步骤1：用户B默认应展示显示桌面按钮');

    // 步骤2：切换回用户A，A 的配置应保持关闭
    console.log('步骤2：切换回用户A并检查配置');
    assertTrue(await switchUser(system, USER_A), '步骤2：切回用户A后应拉起桌面会话');
    await sleep(3000);

    const cfgA = await getShowDesktopCfg(system);
    console.log(`用户A enableShowDesktop=${cfgA}`);
    assertTrue(cfgA === 'false', '步骤2：用户A登录后 enableShowDesktop 应保持关闭');
    assertTrue(await waitShowDesktopState(system, false), '步骤2：用户A登录后任务栏不应展示显示桌面按钮');
  }, { timeout: 1800000, tags: ['1502459', 'level2', 'remote'] });

  afterAll(async ({ system, uos }) => {
    const { setShowDesktopCfg, waitShowDesktopState } = await import(`${CASE_DIR}midscene_dde/common/dock_node_common.ts`);
    try {
      if ((await currentUser(system)) !== USER_A) {
        await switchUser(system, USER_A);
      }
      await setShowDesktopCfg(system, origShowDesktop || 'true');
      await waitShowDesktopState(system, (origShowDesktop || 'true') === 'true');
      if (modeChanged) {
        await system.exec("gsettings set com.deepin.dde.dock display-mode 'fashion'");
        await system.exec('systemctl --user restart dde-shell@DDE.service');
        await sleep(14000);
      }
      // 清理临时自动登录配置（不重启 lightdm，保持用户A在线）
      const pwd = (await currentUser(system)) === USER_B ? PWD_B : aPassword;
      await system.exec(`echo '${pwd}' | sudo -S rm -f ${AUTOLOGIN_CONF} 2>/dev/null || true`);
      await allowLocalX(system);
      await uos.showDesktop();
      console.log('afterAll：用户A显示桌面配置已恢复，临时自动登录配置已清理');
    } catch (e) {
      console.log(`afterAll 恢复失败（不影响用例判定）：${e.message}`);
    }
  });
});
