/**
 * 用例 PMSID: 2000651
 * 用例标题: 【任务栏】【显示桌面】打开任务栏托盘窗口，触发"显示桌面"时直接关闭
 * 生成时间: 2026-11-25
 * 用例编写人: UT005571(王艺桥)
 */

// 备注：托盘窗口图标（^）需托盘区有≥2个应用图标才出现，本机为纯净系统，故注册 2 个假托盘图标，结束后清理还原


describe('2000651-【任务栏】【显示桌面】打开任务栏托盘窗口，触发"显示桌面"时直接关闭', () => {
  const PANEL_WIN = 'dde-shell/panelpopup';
  // 快捷设置/插件面板：宽 300+ 像素；托盘窗口（折叠面板）只有 94x52，靠尺寸区分
  const TRAY_W_MIN = 40;
  const TRAY_W_MAX = 200;
  const TRAY_H_MIN = 30;
  const TRAY_H_MAX = 130;
  const AREA_PROMPT = '任务栏最右侧显示桌面区域的空白按钮（紧贴屏幕右下角）';

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  /** 读取 dde-shell 弹层几何 */
  async function panelSize(system) {
    const r = await system.exec('xwininfo -root -tree 2>/dev/null | grep "' + PANEL_WIN + '" | head -1');
    const m = String(r.stdout || '').match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
    if (!m) {
      return { width: 0, height: 0 };
    }
    return { width: Number(m[1]), height: Number(m[2]) };
  }

  /** 大面板（快捷设置、插件弹框）是否展开 */
  async function waitBigPanel(system, expectedOpen, timeoutMs = 20000) {
    const start = Date.now();
    let size = { width: 0, height: 0 };
    let open = false;
    while (Date.now() - start < timeoutMs) {
      size = await panelSize(system);
      open = size.width >= 200 && size.height >= 100;
      if (open === expectedOpen) {
        return { open, ...size };
      }
      await sleep(500);
    }
    return { open, ...size };
  }

  /** 托盘窗口（折叠面板）是否展开 */
  async function waitTrayPanel(system, expectedOpen, timeoutMs = 15000) {
    const start = Date.now();
    let size = { width: 0, height: 0 };
    let open = false;
    while (Date.now() - start < timeoutMs) {
      size = await panelSize(system);
      open = size.width >= TRAY_W_MIN && size.width <= TRAY_W_MAX
        && size.height >= TRAY_H_MIN && size.height <= TRAY_H_MAX;
      if (open === expectedOpen) {
        return { open, ...size };
      }
      await sleep(500);
    }
    return { open, ...size };
  }

  /** 打开文件管理器与控制中心两个应用窗口 */
  async function openAppWindows(uos) {
    const fm = await uos.openApp('文件管理器');
    console.log(`文件管理器打开${fm ? '成功' : '失败'}`);
    const cc = await uos.openApp('控制中心');
    console.log(`控制中心打开${cc ? '成功' : '失败'}`);
    await sleep(3000);
  }

  /** 屏幕上是否还有应用窗口（文件管理器或控制中心） */
  async function hasAppWindow(agent) {
    return agent.aiBoolean('屏幕上能看到文件管理器窗口（带有标题栏和文件列表）或控制中心窗口');
  }


  /** 点击任务栏最右侧的"显示桌面区域" */
  async function showDesktopByArea(agent) {
    await agent.aiTap(AREA_PROMPT, { deepThink: true });
    await sleep(1200);
  }

  /** 使用快捷键 Super+D 触发显示桌面 */
  async function showDesktopByShortcut(device) {
    await device.pressKey('Super', 'd');
    await sleep(1200);
  }

  /** 应用窗口被隐藏时用快捷键还原，便于下一条用例复用同一批窗口 */
  async function ensureWindowsVisible(agent, device) {
    if (await agent.aiBoolean('屏幕上能看到文件管理器窗口或控制中心窗口')) {
      return;
    }
    await device.pressKey('Super', 'd');
    await sleep(2500);
  }

  /** 点击任务栏图标，视觉定位偶发失败时自动重试 */
  async function tapIcon(agent, prompt, retries = 2) {
    for (let i = 0; i < retries; i++) {
      try {
        await agent.aiTap(prompt, { deepThink: true });
        return;
      } catch (err) {
        if (i === retries - 1) {
          throw err;
        }
        console.log(`图标定位失败，重试第 ${i + 1} 次：${String(err).slice(0, 80)}`);
        await sleep(1500);
      }
    }
  }

  /** 关闭所有弹层 */
  async function closeAllPanels(agent, device, system) {
    await device.pressKey('Escape');
    await sleep(800);
    await agent.aiTap('屏幕中央的空白区域', { deepThink: false });
    await sleep(800);
    await device.pressKey('Escape');
    await sleep(800);
  }

  // 每轮运行使用唯一标识，避免上一轮残留的 systemd 单元与临时文件互相干扰
  const RUN_ID = Date.now();
  const TRAY_FAKE_PY = `/tmp/midscene-${RUN_ID}-tray.py`;
  const TRAY_UNIT_PREFIX = `midscene-${RUN_ID}`;
  const TRAY_FAKE_B64 = 'IyDlgYfnmoTnrKzkuInmlrkgU3RhdHVzTm90aWZpZXJJdGVtIOaJmOebmOWbvuagh++8iOaJmOebmOeql+WPo+mdouadv+aLluWKqOeUqOS+iyAxNTAzMTk3IOeUqO+8iQojIOeUqOazlTogcHl0aG9uMyA8ZmlsZT4gPHRhZz4gPHI+IDxnPiA8Yj4KaW1wb3J0IG9zCmltcG9ydCBzeXMKaW1wb3J0IGRidXMKaW1wb3J0IGRidXMuc2VydmljZQppbXBvcnQgZGJ1cy5tYWlubG9vcC5nbGliCmZyb20gZ2kucmVwb3NpdG9yeSBpbXBvcnQgR0xpYgoKSVRFTV9JRkFDRSA9ICdvcmcua2RlLlN0YXR1c05vdGlmaWVySXRlbScKV0FUQ0hFUl9CVVMgPSAnb3JnLmtkZS5TdGF0dXNOb3RpZmllcldhdGNoZXInCldBVENIRVJfUEFUSCA9ICcvU3RhdHVzTm90aWZpZXJXYXRjaGVyJwpQUk9QU19JRkFDRSA9ICdvcmcuZnJlZWRlc2t0b3AuREJ1cy5Qcm9wZXJ0aWVzJwoKCmRlZiBtYWtlX3BpeG1hcChzaXplLCByZ2IpOgogICAgciwgZywgYiA9IHJnYgogICAgZGF0YSA9IGJ5dGVhcnJheSgpCiAgICBmb3IgeSBpbiByYW5nZShzaXplKToKICAgICAgICBmb3IgeCBpbiByYW5nZShzaXplKToKICAgICAgICAgICAgaW5zaWRlID0gMiA8PSB4IDwgc2l6ZSAtIDIgYW5kIDIgPD0geSA8IHNpemUgLSAyCiAgICAgICAgICAgIGlmIGluc2lkZSBhbmQgKHggPCA1IG9yIHkgPCA1KToKICAgICAgICAgICAgICAgIGRhdGEuZXh0ZW5kKCgyNTUsIG1pbigyNTUsIHIgKyA4MCksIG1pbigyNTUsIGcgKyA4MCksIG1pbigyNTUsIGIgKyA4MCkpKQogICAgICAgICAgICBlbGlmIGluc2lkZToKICAgICAgICAgICAgICAgIGRhdGEuZXh0ZW5kKCgyNTUsIHIsIGcsIGIpKQogICAgICAgICAgICBlbHNlOgogICAgICAgICAgICAgICAgZGF0YS5leHRlbmQoKDAsIDAsIDAsIDApKQogICAgcmV0dXJuIGRidXMuQXJyYXkoWyhzaXplLCBzaXplLCBkYnVzLkJ5dGVBcnJheShieXRlcyhkYXRhKSkpXSwgc2lnbmF0dXJlPScoaWlheSknKQoKCmNsYXNzIEl0ZW0oZGJ1cy5zZXJ2aWNlLk9iamVjdCk6CiAgICBkZWYgX19pbml0X18oc2VsZiwgYnVzLCB0YWcsIHJnYik6CiAgICAgICAgc2VsZi50YWcgPSB0YWcKICAgICAgICBzZWxmLnJnYiA9IHJnYgogICAgICAgIGRidXMuc2VydmljZS5PYmplY3QuX19pbml0X18oc2VsZiwgYnVzLCAnL1N0YXR1c05vdGlmaWVySXRlbScpCgogICAgZGVmIHByb3BzKHNlbGYpOgogICAgICAgIHJldHVybiB7CiAgICAgICAgICAgICdJZCc6IGRidXMuU3RyaW5nKHNlbGYudGFnKSwKICAgICAgICAgICAgJ0NhdGVnb3J5JzogZGJ1cy5TdHJpbmcoJ0FwcGxpY2F0aW9uU3RhdHVzJyksCiAgICAgICAgICAgICdTdGF0dXMnOiBkYnVzLlN0cmluZygnQWN0aXZlJyksCiAgICAgICAgICAgICdUaXRsZSc6IGRidXMuU3RyaW5nKHNlbGYudGFnKSwKICAgICAgICAgICAgJ0ljb25OYW1lJzogZGJ1cy5TdHJpbmcoJycpLAogICAgICAgICAgICAnSWNvblBpeG1hcCc6IG1ha2VfcGl4bWFwKDIyLCBzZWxmLnJnYiksCiAgICAgICAgICAgICdJY29uVGhlbWVQYXRoJzogZGJ1cy5TdHJpbmcoJycpLAogICAgICAgICAgICAnT3ZlcmxheUljb25OYW1lJzogZGJ1cy5TdHJpbmcoJycpLAogICAgICAgICAgICAnT3ZlcmxheUljb25QaXhtYXAnOiBkYnVzLkFycmF5KFtdLCBzaWduYXR1cmU9JyhpaWF5KScpLAogICAgICAgICAgICAnQXR0ZW50aW9uSWNvbk5hbWUnOiBkYnVzLlN0cmluZygnJyksCiAgICAgICAgICAgICdBdHRlbnRpb25JY29uUGl4bWFwJzogZGJ1cy5BcnJheShbXSwgc2lnbmF0dXJlPScoaWlheSknKSwKICAgICAgICAgICAgJ0F0dGVudGlvbk1vdmllTmFtZSc6IGRidXMuU3RyaW5nKCcnKSwKICAgICAgICAgICAgJ1Rvb2xUaXAnOiBkYnVzLlN0cnVjdCgoZGJ1cy5TdHJpbmcoJycpLCBkYnVzLkFycmF5KFtdLCBzaWduYXR1cmU9JyhpaWF5KScpLAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBkYnVzLlN0cmluZyhzZWxmLnRhZyksIGRidXMuU3RyaW5nKCcnKSksIHNpZ25hdHVyZT0nc2EoaWlheSlzcycpLAogICAgICAgICAgICAnSXRlbUlzTWVudSc6IGRidXMuQm9vbGVhbihGYWxzZSksCiAgICAgICAgICAgICdNZW51JzogZGJ1cy5PYmplY3RQYXRoKCcvTk9fREJVU01FTlUnKSwKICAgICAgICAgICAgJ1dpbmRvd0lkJzogZGJ1cy5JbnQzMigwKSwKICAgICAgICB9CgogICAgQGRidXMuc2VydmljZS5tZXRob2QoUFJPUFNfSUZBQ0UsIGluX3NpZ25hdHVyZT0nc3MnLCBvdXRfc2lnbmF0dXJlPSd2JykKICAgIGRlZiBHZXQoc2VsZiwgaWZhY2UsIHByb3ApOgogICAgICAgIHJldHVybiBzZWxmLnByb3BzKClbcHJvcF0KCiAgICBAZGJ1cy5zZXJ2aWNlLm1ldGhvZChQUk9QU19JRkFDRSwgaW5fc2lnbmF0dXJlPSdzJywgb3V0X3NpZ25hdHVyZT0nYXtzdn0nKQogICAgZGVmIEdldEFsbChzZWxmLCBpZmFjZSk6CiAgICAgICAgcmV0dXJuIGRidXMuRGljdGlvbmFyeShzZWxmLnByb3BzKCksIHNpZ25hdHVyZT0nc3YnKQoKICAgIEBkYnVzLnNlcnZpY2UubWV0aG9kKFBST1BTX0lGQUNFLCBpbl9zaWduYXR1cmU9J3NzdicsIG91dF9zaWduYXR1cmU9JycpCiAgICBkZWYgU2V0KHNlbGYsIGlmYWNlLCBwcm9wLCB2YWx1ZSk6CiAgICAgICAgcGFzcwoKICAgIEBkYnVzLnNlcnZpY2UubWV0aG9kKElURU1fSUZBQ0UsIGluX3NpZ25hdHVyZT0naWknLCBvdXRfc2lnbmF0dXJlPScnKQogICAgZGVmIEFjdGl2YXRlKHNlbGYsIHgsIHkpOgogICAgICAgIHByaW50KCdBY3RpdmF0ZScsIHNlbGYudGFnLCB4LCB5LCBmbHVzaD1UcnVlKQoKICAgIEBkYnVzLnNlcnZpY2UubWV0aG9kKElURU1fSUZBQ0UsIGluX3NpZ25hdHVyZT0naWknLCBvdXRfc2lnbmF0dXJlPScnKQogICAgZGVmIFNlY29uZGFyeUFjdGl2YXRlKHNlbGYsIHgsIHkpOgogICAgICAgIHByaW50KCdTZWNvbmRhcnlBY3RpdmF0ZScsIHNlbGYudGFnLCBmbHVzaD1UcnVlKQoKICAgIEBkYnVzLnNlcnZpY2UubWV0aG9kKElURU1fSUZBQ0UsIGluX3NpZ25hdHVyZT0naWknLCBvdXRfc2lnbmF0dXJlPScnKQogICAgZGVmIENvbnRleHRNZW51KHNlbGYsIHgsIHkpOgogICAgICAgIHByaW50KCdDb250ZXh0TWVudScsIHNlbGYudGFnLCB4LCB5LCBmbHVzaD1UcnVlKQoKICAgIEBkYnVzLnNlcnZpY2UubWV0aG9kKElURU1fSUZBQ0UsIGluX3NpZ25hdHVyZT0naWknLCBvdXRfc2lnbmF0dXJlPScnKQogICAgZGVmIFNjcm9sbChzZWxmLCBkZWx0YSwgb3JpZW50YXRpb24pOgogICAgICAgIHBhc3MKCgpkZWYgbWFpbigpOgogICAgdGFnID0gc3lzLmFyZ3ZbMV0gaWYgbGVuKHN5cy5hcmd2KSA+IDEgZWxzZSAnbWlkc2NlbmUtdHJheS1hJwogICAgcmdiID0gdHVwbGUoaW50KHYpIGZvciB2IGluIHN5cy5hcmd2WzI6NV0pIGlmIGxlbihzeXMuYXJndikgPiA0IGVsc2UgKDIyMCwgNjAsIDYwKQogICAgZGJ1cy5tYWlubG9vcC5nbGliLkRCdXNHTWFpbkxvb3Aoc2V0X2FzX2RlZmF1bHQ9VHJ1ZSkKICAgIGJ1cyA9IGRidXMuU2Vzc2lvbkJ1cygpCiAgICBJdGVtKGJ1cywgdGFnLCByZ2IpCiAgICBuYW1lID0gJ29yZy5taWRzY2VuZS4nICsgdGFnCiAgICBidXNfbmFtZSA9IGRidXMuc2VydmljZS5CdXNOYW1lKG5hbWUsIGJ1cykKICAgIHdhdGNoZXIgPSBkYnVzLkludGVyZmFjZShidXMuZ2V0X29iamVjdChXQVRDSEVSX0JVUywgV0FUQ0hFUl9QQVRIKSwgV0FUQ0hFUl9CVVMpCiAgICB3YXRjaGVyLlJlZ2lzdGVyU3RhdHVzTm90aWZpZXJJdGVtKG5hbWUpCiAgICB3aXRoIG9wZW4oJy90bXAvJXMucGlkJyAlIHRhZywgJ3cnKSBhcyBmaDoKICAgICAgICBmaC53cml0ZShzdHIob3MuZ2V0cGlkKCkpKQogICAgcHJpbnQoJ3JlZ2lzdGVyZWQnLCB0YWcsIGZsdXNoPVRydWUpCiAgICBHTGliLk1haW5Mb29wKCkucnVuKCkKCgppZiBfX25hbWVfXyA9PSAnX19tYWluX18nOgogICAgbWFpbigpCg==';
  const CHEVRON_PROMPT = '任务栏托盘区域最左侧的向上箭头形状的托盘窗口图标（位于时间日期左侧，用于展开或收起托盘窗口面板）';

  /** 读取/设置托盘区折叠状态（true 时托盘图标收进托盘窗口，图标不可见） */
  async function getTrayCollapsed(system) {
    const r = await system.exec('dde-dconfig get -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k isCollapsed 2>/dev/null | tail -1');
    return String(r.stdout || '').trim();
  }

  async function setTrayCollapsed(system, value) {
    await system.exec(`dde-dconfig set -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k isCollapsed -v ${value} 2>/dev/null; true`);
    await sleep(800);
  }

  /** 注册 2 个假托盘图标，托盘区有 2 个以上图标时才会出现托盘窗口图标（^） */
  async function startFakeTrayItems(system) {
    await system.exec(`echo '${TRAY_FAKE_B64}' | base64 -d > ${TRAY_FAKE_PY}`);
    for (const [unit, args] of [['fb1', 'fb1 220 60 60'], ['fb2', 'fb2 60 160 90']]) {
      await system.exec(`systemd-run --user --unit=${TRAY_UNIT_PREFIX}-${unit} --setenv=XDG_RUNTIME_DIR=/run/user/1000 --setenv=DISPLAY=:0 --setenv=XAUTHORITY=/home/uos/.Xauthority python3 ${TRAY_FAKE_PY} ${args} 2>&1`);
    }
    const start = Date.now();
    while (Date.now() - start < 30000) {
      const r = await system.exec('busctl --user get-property org.kde.StatusNotifierWatcher /StatusNotifierWatcher org.kde.StatusNotifierWatcher RegisteredStatusNotifierItems 2>/dev/null');
      const count = (String(r.stdout || '').match(/StatusNotifierItem/g) || []).length;
      if (count >= 3) {
        console.log(`托盘区已注册 ${count} 个应用图标，托盘窗口图标（^）已出现`);
        return count;
      }
      await sleep(1000);
    }
    throw new Error('假托盘图标未注册成功，托盘窗口图标（^）不会出现');
  }

  /** 停止假托盘图标并清理临时文件 */
  async function stopFakeTrayItems(system) {
    for (const unit of ['fb1', 'fb2']) {
      await system.exec(`systemctl --user stop ${TRAY_UNIT_PREFIX}-${unit}.service 2>/dev/null; systemctl --user reset-failed ${TRAY_UNIT_PREFIX}-${unit}.service 2>/dev/null; true`);
    }
    await system.exec(`rm -f ${TRAY_FAKE_PY}`);
    await sleep(1000);
  }

  /** 点击托盘窗口图标（^）打开托盘窗口，点击多次可展开/收起 */
  async function openTrayPanel(agent, device, system) {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await tapIcon(agent, CHEVRON_PROMPT);
      const panel = await waitTrayPanel(system, true, 12000);
      if (panel.open) {
        console.log(`托盘窗口已展开：${panel.width}x${panel.height}`);
        return panel;
      }
      console.log(`第 ${attempt} 次点击托盘窗口图标未展开，重试`);
      await device.pressKey('Escape');
      await sleep(1000);
    }
    throw new Error('无法打开任务栏托盘窗口');
  }


  let initEnv = null;

  beforeAll(async ({ device, system, uos }) => {
    console.log('初始环境: 打开应用窗口并注册假托盘图标');
    await device.pressKey('Escape');
    await sleep(500);
    await openAppWindows(uos);
    initEnv = { trayCollapsed: await getTrayCollapsed(system) };
    await startFakeTrayItems(system);
  });

  test('2000651-点击显示桌面区域：打开任务栏托盘窗口，触发"显示桌面"时直接关闭', async ({ agent, device, system }) => {
    await ensureWindowsVisible(agent, device);
    // 步骤1: 打开多个应用到桌面，并点击任务栏的托盘窗口图标
    console.log('步骤1: 点击托盘窗口图标');
    await openTrayPanel(agent, device, system);
    await agent.logScreenshot('步骤1-托盘窗口已展开');

    // 步骤2: 点击任务栏最右侧的"显示桌面区域"，托盘窗口应直接关闭
    console.log('步骤2: 点击任务栏最右侧的"显示桌面区域"');
    await showDesktopByArea(agent);
    const trayClosed = await waitTrayPanel(system, false, 20000);
    if (trayClosed.open) {
      throw new Error(`点击显示桌面区域后，托盘窗口未关闭（当前 ${trayClosed.width}x${trayClosed.height}）`);
    }

    // 预期1：显示桌面，隐藏所有打开的应用窗口
    await agent.aiAssert('屏幕上看不到任何应用窗口，只显示桌面图标和底部任务栏');

    // 步骤4: 再次点击托盘窗口图标，托盘窗口能正常弹出
    console.log('步骤4: 再次点击托盘窗口图标');
    await openTrayPanel(agent, device, system);
    await agent.logScreenshot('步骤5-再次点击托盘窗口图标，面板正常展开');
    await agent.aiAssert('任务栏托盘区域上方弹出了托盘窗口面板，面板内能看到托盘应用图标');
  }, { timeout: 360000, tags: ['2000651', 'level3'] });

  test('2000651-快捷键Super+D：打开任务栏托盘窗口，触发"显示桌面"时直接关闭', async ({ agent, device, system }) => {
    await ensureWindowsVisible(agent, device);
    console.log('步骤1: 点击托盘窗口图标');
    await openTrayPanel(agent, device, system);
    await agent.logScreenshot('步骤1-托盘窗口已展开');

    // 步骤3: 使用快捷键 Super+D，托盘窗口应直接关闭
    console.log('步骤3: 使用快捷键 Super+D');
    await showDesktopByShortcut(device);
    const trayClosed = await waitTrayPanel(system, false, 20000);
    if (trayClosed.open) {
      throw new Error(`按下快捷键后，托盘窗口未关闭（当前 ${trayClosed.width}x${trayClosed.height}）`);
    }

    // 预期1：显示桌面，隐藏所有打开的应用窗口
    await agent.aiAssert('屏幕上看不到任何应用窗口，只显示桌面图标和底部任务栏');

    // 步骤4: 再次点击托盘窗口图标，托盘窗口能正常弹出
    console.log('步骤4: 再次点击托盘窗口图标');
    await openTrayPanel(agent, device, system);
    await agent.logScreenshot('步骤5-再次点击托盘窗口图标，面板正常展开');
    await agent.aiAssert('任务栏托盘区域上方弹出了托盘窗口面板，面板内能看到托盘应用图标');
  }, { timeout: 360000, tags: ['2000651', 'level3'] });

  afterAll(async ({ agent, device, system }) => {
    console.log('环境清理: 关闭弹层、清理假托盘图标、还原桌面与折叠状态');
    await closeAllPanels(agent, device, system);
    await stopFakeTrayItems(system);
    // 折叠状态必须还原，否则托盘图标会一直收在托盘窗口里看不见
    const trayNow = await getTrayCollapsed(system);
    if (initEnv.trayCollapsed && trayNow !== initEnv.trayCollapsed) {
      console.log(`托盘折叠状态被改为 ${trayNow}（初始 ${initEnv.trayCollapsed}），恢复为初始状态`);
      await setTrayCollapsed(system, initEnv.trayCollapsed);
    }
    await ensureWindowsVisible(agent, device);
    await system.exec('killall dde-file-manager dde-control-center 2>/dev/null; true');
    await sleep(1000);
    await device.pressKey('Escape');
  });
});
