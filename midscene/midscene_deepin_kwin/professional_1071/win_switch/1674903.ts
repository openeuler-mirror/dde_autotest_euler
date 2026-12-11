/**
 * 用例 PMSID: 1674903
 * 用例标题: 窗口切换器圆角检查
 * 生成时间: 2026-11-24
 * 用例编写人: UT003217（寇慧莹）
 */

describe('1674903-窗口切换器圆角检查', () => {
  let suiteStartTime = '';

  beforeAll(async ({ device, uos, agent, system }) => {
    suiteStartTime = new Date().toLocaleString('zh-CN', { hour12: false });
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
    await uos.setWindowEffect('最佳视觉');
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1674903-窗口切换器圆角检查', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // ========== 辅助函数：通过控制中心 UI 设置窗口圆角 ==========
    const setCornerRadius = async (level) => {
      console.log(`  [圆角] 设置窗口圆角为: ${level}`);
      await uos.openApp('控制中心', 3000, 30000);
      await agent.aiWaitFor('控制中心窗口已显示，左侧存在系统、网络、个性化等设置项', { timeoutMs: 30000, checkIntervalMs: 3000 });
      await agent.aiTap('个性化', { deepThink: true });
      await agent.aiWaitFor('个性化设置页面已显示', { timeoutMs: 15000, checkIntervalMs: 3000 });
      await agent.aiTap('窗口效果', { deepThink: true });
      await agent.aiWaitFor('窗口效果设置页面已显示', { timeoutMs: 15000, checkIntervalMs: 3000 });
      await agent.aiAction('在窗口效果页面中滚动直到"窗口圆角"设置项可见', { deepThink: true, timeout: 15000 });
      try {
        await agent.aiTap(`窗口圆角设置中的"${level}"选项`, { deepThink: true, timeout: 8000 });
      } catch (e) {
        console.log(`  [圆角] 未直接定位到"${level}"选项，滚动后重试`);
        await agent.aiAction('在窗口效果页面中滚动直到"窗口圆角"设置项可见', { deepThink: true, timeout: 15000 });
        await agent.aiTap(`窗口圆角设置中的"${level}"选项`, { deepThink: true });
      }
      await agent.aiAssert(`窗口圆角已设置为"${level}"，该选项处于选中高亮状态`, { deepThink: true });
      // 关闭控制中心
      await system.exec('killall dde-control-center 2>/dev/null || true');
      await agent.aiWaitFor('控制中心窗口已关闭，桌面可见', { timeoutMs: 10000, checkIntervalMs: 2000 });
    };

    // ========== 辅助函数：唤起/松开切换器 ==========
    const pressSwitcherKeys = async (pressKeys) => {
      await device.releaseAllKeys();
      console.log(`  [按键] 按下: Alt + ${pressKeys.join('+')}`);
      await device.keyDown('Alt');
      if (pressKeys.includes('Shift')) {
        if (pressKeys.includes('`')) {
          await device.pressKey('Shift', '`');
        } else {
          await device.pressKey('Shift', 'Tab');
        }
      } else {
        if (pressKeys.includes('`')) {
          await device.pressKey('`');
        } else {
          await device.pressKey('Tab');
        }
      }
    };

    const releaseSwitcherKeys = async () => {
      console.log('  [按键] 松开');
      await device.keyUp('Alt');
      await device.releaseAllKeys();
    };

    // 辅助函数：确保活动窗口是终端（Alt+~ 同应用切换器需要）
    const activateTerminal = async (label) => {
      const termIdsRes = await system.exec('xdotool search --class deepin-terminal 2>/dev/null | head -1');
      const termId = (termIdsRes.stdout || '').trim();
      if (termId) {
        console.log(`${label}: 激活终端窗口ID=${termId}`);
        await system.exec(`xdotool windowactivate ${termId} 2>/dev/null`);
        await agent.aiWaitFor('终端窗口已处于活动状态，位于桌面最前', { timeoutMs: 5000, checkIntervalMs: 1000 });
      }
    };

    // 辅助函数：打开 10 个终端窗口
    const openTerminals = async (label) => {
      console.log(`${label}: 打开 10 个终端窗口`);
      await system.exec('killall -9 deepin-terminal 2>/dev/null || true');
      for (let i = 0; i < 10; i++) {
        await device.pressKey('Ctrl', 'Alt', 'T');
      }
      // 轮询等待 10 个终端窗口全部打开
      let windowCount = 0;
      for (let t = 0; t < 60; t++) {
        const countRes = await system.exec('xdotool search --onlyvisible --class deepin-terminal 2>/dev/null | wc -l');
        windowCount = parseInt((countRes.stdout || '').trim());
        if (windowCount >= 10) break;
      }
      console.log(`已打开终端窗口数量: ${windowCount}`);
      assertTrue(windowCount >= 10, `${label}: 需打开10个窗口，实际 ${windowCount} 个`);
    };

    // 辅助函数：在当前窗口效果下测试4种快捷键的圆角
    const testSwitcherCorners = async (effectLabel, expectedDesc) => {
      // Alt+Tab
      console.log(`\n  ${effectLabel}-Alt+Tab`);
      await pressSwitcherKeys(['Tab']);
      await agent.aiWaitFor('窗口切换器已打开，显示窗口缩略图', { timeoutMs: 30000, checkIntervalMs: 3000 });
      await agent.logScreenshot(`${effectLabel}-Alt+Tab`);
      await agent.aiAssert(
        `窗口切换器已打开，${expectedDesc}`,
        { deepThink: true }
      );
      await releaseSwitcherKeys();
      await agent.aiWaitFor('窗口切换器已关闭', { timeoutMs: 15000, checkIntervalMs: 3000 });

      // Alt+Shift+Tab
      console.log(`  ${effectLabel}-Alt+Shift+Tab`);
      await pressSwitcherKeys(['Shift', 'Tab']);
      await agent.aiWaitFor('窗口切换器已打开，显示窗口缩略图', { timeoutMs: 30000, checkIntervalMs: 3000 });
      await agent.logScreenshot(`${effectLabel}-Alt+Shift+Tab`);
      await agent.aiAssert(
        `窗口切换器已打开，${expectedDesc}`,
        { deepThink: true }
      );
      await releaseSwitcherKeys();
      await agent.aiWaitFor('窗口切换器已关闭', { timeoutMs: 15000, checkIntervalMs: 3000 });

      // Alt+~（同应用切换器，需激活终端）
      console.log(`  ${effectLabel}-Alt+~`);
      await activateTerminal(`${effectLabel}-Alt+~`);
      await pressSwitcherKeys(['`']);
      await agent.aiWaitFor('窗口切换器已打开，显示窗口缩略图', { timeoutMs: 30000, checkIntervalMs: 3000 });
      await agent.logScreenshot(`${effectLabel}-Alt+~`);
      await agent.aiAssert(
        `窗口切换器已打开，${expectedDesc}`,
        { deepThink: true }
      );
      await releaseSwitcherKeys();
      await agent.aiWaitFor('窗口切换器已关闭', { timeoutMs: 15000, checkIntervalMs: 3000 });

      // Alt+Shift+~（同应用切换器，需激活终端）
      console.log(`  ${effectLabel}-Alt+Shift+~`);
      await activateTerminal(`${effectLabel}-Alt+Shift+~`);
      await pressSwitcherKeys(['Shift', '`']);
      await agent.aiWaitFor('窗口切换器已打开，显示窗口缩略图', { timeoutMs: 30000, checkIntervalMs: 3000 });
      await agent.logScreenshot(`${effectLabel}-Alt+Shift+~`);
      await agent.aiAssert(
        `窗口切换器已打开，${expectedDesc}`,
        { deepThink: true }
      );
      await releaseSwitcherKeys();
      await agent.aiWaitFor('窗口切换器已关闭', { timeoutMs: 15000, checkIntervalMs: 3000 });
    };

    // ========== 前置条件：设置窗口圆角为"大" ==========
    console.log('前置条件：设置窗口效果为最佳视觉，窗口圆角为"大"');
    await uos.setWindowEffect('最佳视觉');
    await setCornerRadius('大');

    // ========== 前置条件：打开 10 个终端窗口 ==========
    await openTerminals('前置条件');

    // ========== 步骤1：最佳视觉+大圆角下测试切换器圆角 ==========
    console.log('\n========== 步骤1：最佳视觉+大圆角下调出切换器，检查圆角 ==========');
    await testSwitcherCorners(
      '步骤1-最佳视觉-大圆角',
      '模糊背景四角为圆角，窗口缩略图四角为圆角，选择框四角为圆角，圆角显示正常'
    );
    console.log('步骤1通过：圆角检查正常');

    // ========== 步骤2：调出窗口右键菜单，检查圆角 ==========
    console.log('\n========== 步骤2：调出窗口右键菜单，检查圆角 ==========');
    await activateTerminal('步骤2');
    // 右键终端窗口标题栏，调出窗口右键菜单
    await agent.aiRightClick('终端窗口标题栏', { deepThink: true });
    await agent.aiWaitFor('窗口右键菜单已显示', { timeout: 10000 });
    await agent.logScreenshot('步骤2-窗口右键菜单');
    await agent.aiAssert(
      '窗口右键菜单圆角显示正常，菜单四角为圆角，无多余的直角显示',
      { deepThink: true }
    );
    console.log('步骤2通过：窗口右键菜单圆角检查正常');
    // 关闭右键菜单
    await device.pressKey('Escape');
    await agent.aiWaitFor('窗口右键菜单已关闭', { timeoutMs: 5000, checkIntervalMs: 1000 });

    // ========== 检查 kwin 崩溃 ==========
    console.log('\n执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);
    assertFalse(hasKwinCrash, '检测到kwin_x11进程崩溃coredump记录，测试失败');

    console.log('所有步骤通过：窗口切换器圆角检查测试完成');

  }, { timeout: 1800000, tags: ['1674903', 'level3', 'professional_1071', 'win_switch'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 关闭终端
    await system.exec('killall -9 deepin-terminal 2>/dev/null || true');
    // 恢复窗口效果为最佳视觉
    await uos.setWindowEffect('最佳视觉');
    // 恢复窗口圆角为默认值"中"
    try {
      await uos.openApp('控制中心', 3000, 30000);
      await agent.aiWaitFor('控制中心窗口已显示，左侧存在系统、网络、个性化等设置项', { timeoutMs: 15000, checkIntervalMs: 3000 });
      await agent.aiTap('个性化', { deepThink: true });
      await agent.aiWaitFor('个性化设置页面已显示', { timeoutMs: 15000, checkIntervalMs: 3000 });
      await agent.aiTap('窗口效果', { deepThink: true });
      await agent.aiWaitFor('窗口效果设置页面已显示', { timeoutMs: 15000, checkIntervalMs: 3000 });
      await agent.aiAction('在窗口效果页面中滚动直到"窗口圆角"设置项可见', { deepThink: true, timeout: 15000 });
      await agent.aiTap('窗口圆角设置中的"中"选项', { deepThink: true });
      await agent.aiAssert('窗口圆角已设置为"中"，该选项处于选中高亮状态', { deepThink: true });
    } catch (e) {
      console.log('恢复窗口圆角为默认设置失败，忽略：', e);
    }
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await system.exec('killall -9 deepin-terminal 2>/dev/null || true');
    await device.releaseAllKeys();
    await uos.showDesktop();
  });
});
