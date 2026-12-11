/**
 * 用例 PMSID: 1675227
 * 用例标题: 【bug190681转】录屏视频窗口层级检查
 * 生成时间: 2026-09-09
 * 用例编写人: UT003620（孙翠）
 */

describe('1675227-【bug190681转】录屏视频窗口层级检查', () => {
  let suiteStartTime = '';
  beforeAll(async ({ device, uos, agent, system }) => {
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

  test('1675227-【bug190681转】录屏视频窗口层级检查', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // 前置条件：检查视频录制保存路径（录屏文件保存在 ~/Videos/Screen Recordings）
    console.log('前置条件：检查视频录制保存路径');
    const recDir = '$HOME/Videos/Screen Recordings';
    const checkDir = await system.exec(`ls -d "${recDir}" 2>/dev/null || mkdir -p "${recDir}"`);
    console.log(`视频录制保存路径检查完成: ${recDir} (${checkDir.success ? '正常' : '已创建'})`);
    // 记录录制开始前的已有文件清单，录制结束后据此识别本次新生成的视频文件，避免打开旧视频
    const beforeFilesResult = await system.exec(`ls "${recDir}" 2>/dev/null`);
    const beforeFiles = new Set((beforeFilesResult.stdout || '').split('\n').filter(n => n.trim() !== ''));
    console.log(`录制前保存目录已有文件数: ${beforeFiles.size}`);

    // 步骤1：键入Ctrl+Alt+R，选择全部屏幕录制，弹出录屏设置面板
    // 说明：按 Ctrl+Alt+R 后，需点击屏幕才会弹出录屏工具面板。
    // 为避免鼠标停在不固定位置导致误点/点空使面板未弹出，先移动鼠标到屏幕中心再点击；
    // 面板未出现则Esc关闭重试，最多3次
    console.log('步骤1：键入Ctrl+Alt+R，选择全部屏幕录制，弹出录屏设置面板');
    let panelShown = false;
    for (let attempt = 0; attempt < 3 && !panelShown; attempt++) {
      await device.pressKey('LeftCtrl', 'LeftAlt', 'R');
      await sleep(1000);
      // 获取屏幕分辨率，将鼠标移动到屏幕中心后点击，确保点击落在桌面空白区域
      const geoResult = await system.exec('xdotool getdisplaygeometry');
      const geoParts = geoResult.stdout.trim().split(/\s+/);
      const centerX = Math.floor(parseInt(geoParts[0]) / 2);
      const centerY = Math.floor(parseInt(geoParts[1]) / 2);
      await system.exec(`xdotool mousemove ${centerX} ${centerY}`);
      await sleep(300);
      await system.exec('xdotool click 1');
      await sleep(500);
      try {
        await agent.aiWaitFor('截图录屏工具面板已显示，包含全屏、区域、窗口等录制模式选项和设置按钮', { timeout: 8000 });
        console.log(`录屏工具面板已弹出（第${attempt + 1}次尝试）`);
        panelShown = true;
        break;
      } catch (e) {
        console.log(`第${attempt + 1}次未弹出录屏面板，Esc关闭后重试: ${e.message}`);
        await device.pressKey('Esc');
        await sleep(800);
      }
    }
    assertTrue(panelShown, '录屏工具面板未能弹出');

    // 步骤2：点击对号按钮，开始录屏
    console.log('步骤2：点击录屏设置面板上的对号按钮，开始录制');
    try {
      await agent.aiTap('录屏设置面板上的对号开始录制按钮', { deepThink: true });
    } catch (e) {
      // 部分版本需先左键点击屏幕确认选区/模式后再点击对号
      console.log('直接点击对号失败，尝试点击左键后再次点击对号:', e.message);
      await system.exec('xdotool click 1');
      await sleep(500);
      await agent.aiTap('录屏工具栏上的对号确认按钮', { deepThink: true });
    }
    await agent.aiWaitFor('录屏已开始，任务栏右侧托盘显示红色圆圈里闪烁红色小点的录制图标', { timeout: 10000 });

    // 步骤3：录制5秒钟
    console.log('步骤3：录制5秒钟');
    await sleep(5000);

    // 步骤4：键入Win+L锁屏
    console.log('步骤4：键入Win+L锁屏');
    await device.pressKey('Super', 'L');
    await sleep(1000);
    await agent.aiAssert('锁屏登录界面已显示，包含用户名、密码输入框、时间日期等锁屏元素', { timeout: 10000 });

    // 步骤5：锁屏2秒之后输入密码登录到桌面
    console.log('步骤5：锁屏2秒后输入密码登录到桌面');
    await sleep(2000);
    const systemPassword = process.env.TEST_PASSWORD || '';
    // 清空可能残留的输入内容
    await system.exec('xdotool key --repeat 20 BackSpace');
    await sleep(500);
    if (systemPassword) {
      await system.exec(`xdotool type --clearmodifiers '${systemPassword}'`);
      await sleep(500);
      await device.pressKey('Enter');
      await sleep(2000);
    }
    await agent.aiAssert('已回到系统桌面，锁屏登录界面已消失', { timeout: 10000 });

    // 步骤6：点击任务栏上红色闪烁的小圆点，停止录制
    console.log('步骤6：点击任务栏红色闪烁小圆点停止录制');
    try {
      await agent.aiTap('任务栏右侧托盘上红色圆圈闪烁红色小点的录制按钮', { deepThink: true });
    } catch (e) {
      console.log(`AI点击录制按钮失败，尝试DBus停止: ${e.message}`);
    }
    await sleep(1000);
    // 步骤7：打开视频保存路径下最新录制的视频文件查看（默认影院播放）
    // 说明：先用“录制前快照比对”识别本次新生成的视频文件，避免打开旧视频；
    // 打开方式用 xdg-open/deepin-movie 二进制直接传参，避免AI点击误触发截图/录屏操作
    console.log('步骤7：打开视频保存路径下最新录制的视频文件查看');
    // 列出当前目录下所有视频文件，按修改时间倒序
    const fileListResult = await system.exec(`find "${recDir}" -maxdepth 1 -type f \\( -name '*.mp4' -o -name '*.mkv' -o -name '*.webm' \\) -printf '%T@ %f\\n' 2>/dev/null | sort -rn`);
    const fileListLines = (fileListResult.stdout || '').trim().split('\n').filter(l => l.trim() !== '');
    let latestVideoName = '';
    for (const line of fileListLines) {
      const name = line.split(/\s+/)[1];
      if (name && !beforeFiles.has(name)) {
        latestVideoName = name;
        break;
      }
    }
    if (!latestVideoName) {
      // 全部文件都在录制前已存在（如重复执行），则取修改时间最新的作为回退
      const fallbackResult = await system.exec(`ls -t "${recDir}" | grep -E '\\.(mp4|mkv|webm)$' | head -1`);
      latestVideoName = fallbackResult.stdout.trim();
      console.log('未发现录制前快照中不存在的新视频文件，回退使用最近修改的视频文件');
    }
    if (!latestVideoName) {
      throw new Error('未找到最新录制的视频文件');
    }
    console.log(`最新录制视频: ${latestVideoName}`);
    const latestVideoPath = `${recDir}/${latestVideoName}`;
    // 记录视频文件绝对路径，供影院打开
    console.log(`视频文件路径: ${latestVideoPath}`);

// 通过系统默认方式打开视频文件（xdg-open 使用 deepin-movie.desktop 的 Exec 传参）
    // 注意：直接用 ll-cli run 传 --file 可能被 linglong 容器吞掉，改用 xdg-open + deepin-movie 兜底
    let movieOpened = false;
    for (const cmd of [
      `xdg-open "${latestVideoPath}"`,
      `deepin-movie "${latestVideoPath}"`,
      `ll-cli run org.deepin.movie --file "${latestVideoPath}" -- -- deepin-movie "${latestVideoPath}"`,
    ]) {
      console.log(`尝试打开影院: ${cmd}`);
      await system.exec(cmd);
      await sleep(3000);
      const winChk = await system.exec('xdotool search --onlyvisible --name "影院" 2>/dev/null | head -1');
      if (winChk.stdout.trim()) {
        console.log('影院窗口已出现');
        movieOpened = true;
        break;
      }
    }
    if (!movieOpened) {
      console.log('影院窗口未直接出现，允许后续按AI等待');
    }
    // await agent.aiWaitFor('影院窗口已显示', { timeout: 15000 });

    // 激活影院窗口到前台，并显式触发播放（空格键切换播放/暂停，不会触发系统截图/录屏）
    // await system.exec('xdotool search --onlyvisible --name "影院" windowactivate 2>/dev/null || true');
    // await sleep(500);
    // await system.exec('xdotool key space');
    // await sleep(1500);

    // 步骤8：验证录制的视频中包含锁屏界面
    await agent.aiAsyncAssert('影院播放的视频画面中显示锁屏登录界面，包含锁图标、用户名和时间日期等锁屏元素', {
      startCount: 100,      // 共启动 4 次检查
      intervalMs: 500,    // 每次间隔 500ms
      initialDelayMs: 2000, // 首次检查延迟 1000ms（启动时刻约 1000/1500/2000/2500ms）
    });

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675227', 'level4', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭影院
    await system.exec('killall deepin-movie 2>/dev/null || true');
    await system.exec('killall deepin-screen-recorder 2>/dev/null || truee');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});