/**
 * 用例 PMSID: 1675287
 * 用例标题: 【235585bug转】复制过程中进入屏保
 * 生成时间: 2026-09-03
 * 用例编写人: UT003620（孙翠）
 */

describe('1675287-【235585bug转】复制过程中进入屏保', () => {
  let suiteStartTime = '';
  beforeAll(async ({ device, uos, agent }) => {
    suiteStartTime = new Date().toLocaleString('zh-CN', { hour12: false });
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1675287-【235585bug转】复制过程中进入屏保', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 前置条件：检查桌面是否有iso文件，如果没有则从resources拷贝到桌面
    console.log('前置条件：检查桌面是否有uos-professional-v25-amd64-20250729-175016.iso');
    const srcIso = `${process.cwd()}/apps/midscene_deepin_kwin/resources/uos-professional-v25-amd64-20250729-175016.iso`;
    const desktopIso = '$HOME/Desktop/uos-professional-v25-amd64-20250729-175016.iso';
    const checkIso = await system.exec(`ls ${desktopIso}`);
    if (!checkIso.success) {
      console.log('桌面未找到iso文件，从resources拷贝到桌面');
      await system.exec(`cp ${srcIso} $HOME/Desktop/`);
    } else {
      console.log('桌面已存在iso文件，无需拷贝');
    }

    // 步骤1：设置屏幕保护闲置时间为1分钟
    console.log('步骤1：设置屏幕保护闲置时间为1分钟');
    await uos.openApp('控制中心');
    await agent.aiWaitFor('系统设置窗口已显示', { timeout: 10000 });
    await agent.aiTap('控制中心左侧导航栏的个性化选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('个性化设置页面已显示', { timeout: 5000 });
    await agent.aiTap('个性化设置页面的屏幕保护选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('屏幕保护设置页面已显示', { timeout: 5000 });
    // 设置闲置时间为1分钟，选择后校验是否生效，未生效则重试
    let idleSetOk = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      await agent.aiTap('屏幕保护设置页面中闲置时间右侧的下拉选择框', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 500));
      await agent.aiTap('下拉菜单中的1分钟选项', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 500));
      try {
        await agent.aiAssert('屏幕保护设置页面中闲置时间显示为1分钟', { timeout: 5000 });
        console.log(`闲置时间已成功设置为1分钟（第${attempt + 1}次尝试）`);
        idleSetOk = true;
        break;
      } catch (e) {
        console.log(`闲置时间设置第${attempt + 1}次未生效，重新设置`);
      }
    }
    if (!idleSetOk) {
      console.log('闲置时间设置多次尝试仍未确认生效，继续执行后续步骤');
    }

    // 步骤2：恢复时需要密码关闭状态
    console.log('步骤2：恢复时需要密码关闭状态');
    // 解析aiQuery返回值是否表示"开启"；必须先识别"不是/未开启/关闭/false/否"等否定表述，避免误判方向
    const parseSwitchOn = (value) => {
      const raw = String(value).trim().toLowerCase();
      if (raw.includes('不') || raw.includes('未') || raw.includes('关') || raw.includes('false') || raw.includes('否')) {
        return false;
      }
      return raw === 'true' || raw.includes('是') || raw.includes('开');
    };
    try {
      const needPassword = await agent.aiQuery('只返回true或false，不要多余描述：屏幕保护设置页面中"恢复时需要密码"开关是否处于开启状态', { timeout: 8000 });
      console.log('【DEBUG】"恢复时需要密码"开关状态:', JSON.stringify(needPassword), '=> 开启:', parseSwitchOn(needPassword));
      if (parseSwitchOn(needPassword)) {
        console.log('"恢复时需要密码"处于开启状态，点击开关关闭');
        await agent.aiTap('屏幕保护设置页面中"恢复时需要密码"的开关按钮', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 500));
      } else {
        console.log('"恢复时需要密码"已是关闭状态，无需操作');
      }
    } catch (e) {
      console.log('未找到"恢复时需要密码"开关，跳过该步骤');
    }
    // 关闭控制中心
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await uos.showDesktop();

    // 步骤3：桌面新建一个文件夹
    console.log('步骤3：桌面新建文件夹');
    await system.exec('mkdir -p $HOME/Desktop/screensaver_test');

    // 步骤4：在桌面复制10个iso文件（后台执行，等待完成）
    console.log('步骤4：在桌面复制10个iso文件');
    await system.exec(`setsid nohup bash -c 'for i in $(seq 1 10); do cp "$HOME/Desktop/uos-professional-v25-amd64-20250729-175016.iso" "$HOME/Desktop/uos-professional-v25-amd64-20250729-175016_copy$i.iso"; done' >/dev/null 2>&1 &`);
    let copyCount = 0;
    for (let i = 0; i < 90; i++) {
      const countRes = await system.exec('ls $HOME/Desktop/*_copy*.iso 2>/dev/null | wc -l');
      copyCount = parseInt(countRes.stdout.trim());
      if (copyCount >= 10) {
        console.log('桌面10个iso副本已复制完成');
        break;
      }
      await new Promise(resolve => setTimeout(resolve, 10000));
    }
    console.log('桌面iso副本数量:', copyCount);

    // 步骤5：全选复制这10个iso文件到新建的文件夹中（后台长耗时，作为复制事件）
    console.log('步骤5：复制桌面上的10个iso文件到新建文件夹');
    await system.exec(`setsid nohup bash -c 'for i in $(seq 1 10); do cp "$HOME/Desktop/uos-professional-v25-amd64-20250729-175016_copy$i.iso" "$HOME/Desktop/screensaver_test/"; done' >/dev/null 2>&1 &`);

    // 轮询等待屏幕进入/保持屏保状态（AI视觉判断，避免依赖 aiWaitFor 的重试次数限制）
    const waitForScreenSaver = async (assertionText, maxChecks, intervalMs) => {
      for (let i = 0; i < maxChecks; i++) {
        try {
          await agent.aiAssert(assertionText, { timeout: 10000 });
          return true;
        } catch (e) {
          await new Promise(resolve => setTimeout(resolve, intervalMs));
        }
      }
      return false;
    };

    // 步骤6：等待屏幕进入屏幕保护模式
    // 注意：本系统 X DPMS 定时器均为 0，deepin 通过合成器显示屏保画面/涂黑/锁屏实现屏保，
    // xset Monitor 状态不可靠，因此改用 AI 视觉轮询识别"屏幕不再显示桌面内容"
    console.log('步骤6：等待屏幕进入屏幕保护模式');
    const blankedDuringCopy = await waitForScreenSaver('屏幕已进入屏幕保护模式，当前屏幕不再显示桌面内容（显示为屏保画面、黑屏或锁屏界面）', 15, 10000);
    console.log('步骤6 是否进入屏幕保护:', blankedDuringCopy);
    assertFalse(!blankedDuringCopy, '等待后屏幕未进入屏幕保护模式');

    // 步骤7：拷贝结束后不会退出屏保
    console.log('步骤7：等待拷贝结束后验证不会退出屏保');
    let folderCount = 0;
    for (let i = 0; i < 90; i++) {
      const countRes = await system.exec('ls $HOME/Desktop/screensaver_test/*.iso 2>/dev/null | wc -l');
      folderCount = parseInt(countRes.stdout.trim());
      if (folderCount >= 10) {
        console.log('文件夹内10个iso文件已复制完成');
        break;
      }
      await new Promise(resolve => setTimeout(resolve, 10000));
    }
    // 确认没有拷贝事件发生（无cp进程）
    const cpRunning = await system.exec('pgrep -f "cp .*iso" 2>/dev/null');
    console.log('拷贝进程是否存在:', cpRunning.success);
    await new Promise(resolve => setTimeout(resolve, 5000));
    const stillBlanked = await waitForScreenSaver('屏幕仍然处于屏幕保护模式，当前屏幕不再显示桌面内容（显示为屏保画面、黑屏或锁屏界面），拷贝结束后没有退出屏保', 6, 5000);
    console.log('步骤7 拷贝结束后是否仍处于屏保:', stillBlanked);
    assertFalse(!stillBlanked, '拷贝结束后屏幕退出了屏保模式');

    // 步骤8：手动唤醒屏幕，再等待1分钟后再次进入屏保
    console.log('步骤8：手动唤醒屏幕');
    await system.exec('xdotool mousemove 960 540');
    await new Promise(resolve => setTimeout(resolve, 3000));
    await agent.aiWaitFor('屏幕已退出屏幕保护，正常显示桌面', { timeout: 15000 });
    console.log('步骤8 已确认屏幕唤醒');
    // 唤醒后闲置时间重新计时，需等待1分钟后屏保才会再次触发，再进行轮询确认
    console.log('再等待1分钟，屏幕再次进入屏幕保护模式');
    await new Promise(resolve => setTimeout(resolve, 65000));
    const reblanked = await waitForScreenSaver('屏幕再次进入屏幕保护模式，当前屏幕不再显示桌面内容（显示为屏保画面、黑屏或锁屏界面）', 15, 10000);
    console.log('再次进入屏保:', reblanked);
    assertFalse(!reblanked, '唤醒后再等待仍未能再次进入屏幕保护模式');

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675287', 'level3', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 唤醒屏幕
    await system.exec('xdotool mousemove 960 540 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 1000));
    // 删除桌面上所有的iso文件和新建文件夹及文件夹里的文件
    await system.exec('rm -f $HOME/Desktop/*.iso 2>/dev/null || true');
    await system.exec('rm -rf $HOME/Desktop/screensaver_test 2>/dev/null || true');
    // 清空回收站里的文件
    await system.exec('rm -rf $HOME/.local/share/Trash/files/* $HOME/.local/share/Trash/info/* 2>/dev/null || true');
    // 设置屏幕保护闲置时间为从不（操作过程中移动鼠标防止屏保再次触发）
    try {
      await system.exec('xdotool mousemove 960 540 2>/dev/null || true');
      await uos.openApp('控制中心');
      await agent.aiWaitFor('系统设置窗口已显示', { timeout: 10000 });
      await system.exec('xdotool mousemove 960 540 2>/dev/null || true');
      await agent.aiTap('控制中心左侧导航栏的个性化选项', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 500));
      await agent.aiWaitFor('个性化设置页面已显示', { timeout: 5000 });
      await agent.aiTap('个性化设置页面的屏幕保护选项', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 500));
      await agent.aiWaitFor('屏幕保护设置页面已显示', { timeout: 5000 });
      await system.exec('xdotool mousemove 960 540 2>/dev/null || true');
      await agent.aiTap('屏幕保护设置页面中闲置时间右侧的下拉选择框', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 500));
      await agent.aiTap('下拉菜单中的从不选项', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 500));
      console.log('已恢复屏幕保护闲置时间为从不');
    } catch (e) {
      console.log('恢复屏幕保护闲置时间为从不失败:', e instanceof Error ? e.message : String(e));
    }
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
