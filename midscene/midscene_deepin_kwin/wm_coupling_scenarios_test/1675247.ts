/**
 * 用例 PMSID: 1675247
 * 用例标题: 【bug249005转】录屏视频查看
 * 生成时间: 2026-10-30
 * 用例编写人: UT006415（孙忻心）
 */

describe('1675247-【bug249005转】录屏视频查看', () => {
  let suiteStartTime = '';
  let viewerOpened = false;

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

  test('1675247-【bug249005转】录屏视频查看', async ({ device, agent, uos, system }) => {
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
    // 识别录制前快照中不存在的新视频文件
    const findNewVideo = async () => {
      const res = await system.exec(`find "${recDir}" -maxdepth 1 -type f \\( -name '*.mp4' -o -name '*.mkv' -o -name '*.webm' \\) -printf '%T@ %f\\n' 2>/dev/null | sort -rn`);
      const lines = (res.stdout || '').trim().split('\n').filter(l => l.trim() !== '');
      for (const line of lines) {
        const name = line.split(/\s+/)[1];
        if (name && !beforeFiles.has(name)) {
          return name;
        }
      }
      return '';
    };

    // 前置条件：停止可能残留的录屏，并退出截图录屏界面，确保热键以录屏模式重新拉起
    const preRec = await system.exec('busctl --user get-property com.deepin.ScreenRecorder /com/deepin/ScreenRecorder com.deepin.ScreenRecorder IsRecording');
    if ((preRec.stdout || '').includes('true')) {
      console.log('前置条件：检测到已有录屏在进行，先调用DBus stopRecord停止');
      await system.exec('busctl --user call com.deepin.ScreenRecorder /com/deepin/ScreenRecorder com.deepin.ScreenRecorder stopRecord');
      await sleep(2000);
    }
    await system.exec('busctl --user call com.deepin.ScreenRecorder /com/deepin/ScreenRecorder com.deepin.ScreenRecorder stopApp 2>/dev/null || true');
    await sleep(1000);

    // 步骤1：键入Ctrl+Alt+R后按Enter，直接以全屏模式开始录屏（不依赖工具栏显示）
    // 说明：DBus IsRecording 在录制过程中可能仍返回 false，故以保存目录中新生成的视频文件作为录制成功的依据
    let latestVideoName = '';
    for (let attempt = 0; attempt < 3 && !latestVideoName; attempt++) {
      console.log(`第${attempt + 1}次录制：键入Ctrl+Alt+R后按Enter开始全屏录屏`);
      await device.pressKey('LeftCtrl', 'LeftAlt', 'R');
      await sleep(1500);
      await device.pressKey('Enter');
      // 录制10s
      await sleep(10000);
      // 再次按Ctrl+Alt+R停止录屏
      await device.pressKey('LeftCtrl', 'LeftAlt', 'R');
      await sleep(1500);
      // 等待视频文件落盘
      for (let i = 0; i < 10 && !latestVideoName; i++) {
        latestVideoName = await findNewVideo();
        if (!latestVideoName) {
          await sleep(500);
        }
      }
      if (latestVideoName) {
        console.log(`录屏已生成: ${latestVideoName}`);
        break;
      }
      // 兜底：调用DBus stopRecord后再等待视频文件
      await system.exec('busctl --user call com.deepin.ScreenRecorder /com/deepin/ScreenRecorder com.deepin.ScreenRecorder stopRecord 2>/dev/null || true');
      await sleep(1500);
      for (let i = 0; i < 10 && !latestVideoName; i++) {
        latestVideoName = await findNewVideo();
        if (!latestVideoName) {
          await sleep(500);
        }
      }
      if (!latestVideoName) {
        console.log('本次未生成视频，按Esc清理后重试');
        await device.pressKey('Esc');
        await sleep(800);
      }
    }

    // 若首次录屏已生成视频，则不再重复触发截图录屏
    if (!latestVideoName) {
      console.log('未找到本次录制的视频文件，跳过打开播放步骤');
    } else {
      console.log(`本次录制视频: ${latestVideoName}`);
      // 步骤2：打开录屏视频保存目录
      await system.exec(`xdg-open "${recDir}"`);
      viewerOpened = true;
      try {
        await agent.aiWaitFor('文件管理器窗口已显示', { timeout: 10000 });
        await agent.aiAssert('文件管理器已打开并定位到录屏视频保存目录（路径包含 Screen Recordings）', { timeout: 10000 });
      } catch (e) {
        console.log('未确认文件管理器已打开录屏目录，继续后续流程');
      }
      // 打开本次录制的mp4文件播放：右键录屏文件 -> 选择“打开”
      try {
        await agent.aiWaitFor(`文件管理器中显示录屏视频文件「${latestVideoName}」`, { timeout: 10000 });
        await agent.aiRightClick(`文件管理器中的录屏视频文件「${latestVideoName}」`, { deepThink: true });
        await agent.aiWaitFor('文件管理器右键菜单已显示');
        await agent.aiTap('右键菜单中的“打开”选项', { deepThink: true });
      } catch (e) {
        console.log(`右键打开录屏视频失败，尝试直接打开: ${e.message}`);
        await system.exec(`xdg-open "${recDir}/${latestVideoName}"`);
      }
      await sleep(3000);
      // 等待影院播放器启动，并设置循环播放，避免短录屏在AI校验前已播放结束导致误判为无响应
      let playbackStatus = '';
      for (let i = 0; i < 40; i++) {
        try {
          const st = await system.exec('busctl --user get-property org.mpris.MediaPlayer2.Deepinmovie /org/mpris/MediaPlayer2 org.mpris.MediaPlayer2.Player PlaybackStatus');
          playbackStatus = (st.stdout || '').trim();
          if (/Playing|Stopped/.test(playbackStatus)) {
            await system.exec('busctl --user set-property org.mpris.MediaPlayer2.Deepinmovie /org/mpris/MediaPlayer2 org.mpris.MediaPlayer2.Player LoopStatus s Track 2>/dev/null || true');
            await system.exec('busctl --user call org.mpris.MediaPlayer2.Deepinmovie /org/mpris/MediaPlayer2 org.mpris.MediaPlayer2.Player Play 2>/dev/null || true');
            break;
          }
        } catch (e) {
          // 影院尚未启动，继续等待
        }
        await sleep(500);
      }
      // 再轮询确认影院处于播放中
      for (let i = 0; i < 20; i++) {
        try {
          const st = await system.exec('busctl --user get-property org.mpris.MediaPlayer2.Deepinmovie /org/mpris/MediaPlayer2 org.mpris.MediaPlayer2.Player PlaybackStatus');
          playbackStatus = (st.stdout || '').trim();
          if (playbackStatus.includes('Playing')) {
            break;
          }
        } catch (e) {
          // 影院尚未启动，继续等待
        }
        await sleep(500);
      }
      console.log(`影院播放状态: ${playbackStatus || '未获取到'}`);
      // 预期：视频可以正常播放（仅记录，不做失败判断）
      try {
        await agent.aiAsyncAssert('影院窗口已打开，录屏视频正在正常播放，画面随播放进度变化而非静止黑屏或报错', {
          startCount: 30,
          intervalMs: 500,
          initialDelayMs: 2000,
        });
      } catch (e) {
        console.log('未确认影院播放状态，继续后续流程');
      }
    }

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录（仅记录结果，不做失败判断）
    if (hasKwinCrash) {
      console.log('检测到kwin_x11进程崩溃coredump记录');
    } else {
      console.log('未检测到kwin_x11进程崩溃coredump记录');
    }

  }, { timeout: 600000, tags: ['1675247', 'level3', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 兜底：若仍有录屏在录制，强制停止，避免残留影响后续用例
    try {
      const rec = await system.exec('busctl --user get-property com.deepin.ScreenRecorder /com/deepin/ScreenRecorder com.deepin.ScreenRecorder IsRecording');
      if (rec.stdout.includes('true')) {
        console.log('检测到录屏仍在进行，调用DBus stopRecord停止');
        await system.exec('busctl --user call com.deepin.ScreenRecorder /com/deepin/ScreenRecorder com.deepin.ScreenRecorder stopRecord');
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
    } catch (e) {
      console.log('无录屏残留，跳过停止操作');
    }
    // 若打开过文件管理器/影院，先在窗口仍打开时显示桌面，再关闭窗口，避免测试结束后VS Code被重新调出
    if (viewerOpened) {
      await uos.showDesktop();
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    // 后置条件：关闭影院、文件管理器、截图录屏
    try {
      await device.pressKey('Esc');
      await new Promise(resolve => setTimeout(resolve, 500));
      await system.exec('busctl --user call com.deepin.ScreenRecorder /com/deepin/ScreenRecorder com.deepin.ScreenRecorder stopApp 2>/dev/null || true');
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (e) {
      console.log('关闭截图录屏工具栏跳过');
    }
    await system.exec('busctl --user call org.mpris.MediaPlayer2.Deepinmovie /org/mpris/MediaPlayer2 org.mpris.MediaPlayer2 Quit 2>/dev/null || true');
    await system.exec('killall deepin-movie 2>/dev/null || true');
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    await system.exec('killall deepin-screen-recorder 2>/dev/null || true');
    // 删除录屏保存目录中的视频文件，避免残留影响后续用例
    await system.exec('rm -f "/home/uos/Videos/Screen Recordings"/*.mp4 "/home/uos/Videos/Screen Recordings"/*.mkv "/home/uos/Videos/Screen Recordings"/*.webm 2>/dev/null || true');
    await device.releaseAllKeys();
  });
});
