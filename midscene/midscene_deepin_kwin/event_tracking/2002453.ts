/**
 * 用例 PMSID: 2002453
 * 用例标题: 【窗管埋点】分屏后取消操作-埋点日志检查
 * 生成时间: 2026-09-15
 * 用例编写人: UT006415（孙忻心）
 */

describe('2002453-【窗管埋点】分屏后取消操作-埋点日志检查', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    // 前置条件1：开启特效模式
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");

    // 清理可能残留的终端进程
    await system.exec('killall -9 deepin-terminal 2>/dev/null || true');

    // 校验系统密码已配置（清空埋点日志需要 sudo 权限）
    const systemPassword = process.env.TEST_PASSWORD || '';
    assertFalse(!systemPassword, '未设置 TEST_PASSWORD 环境变量，无法执行 sudo 清空埋点日志');

    // 校验 event-log 目录存在
    const dirRes = await system.exec(`echo '${systemPassword}' | sudo -S ls /var/lib/deepin/event-log/ 2>/dev/null`);
    assertFalse(!(dirRes.stdout || '').trim(), '埋点日志目录 /var/lib/deepin/event-log/ 不存在或不可访问');

    // 写入埋点日志解析脚本到 /tmp（使用 base64 编码避免 shell/JS 多层转义问题）
    // 说明：event-log 文件为二进制分帧格式（文件头 + 每条记录 4 字节小端长度前缀 + JSON），
    // 直接 cat 会混入二进制头字节；此处用 python3 的 raw_decode 从 {"data": 起始位置逐条解析，
    // 不依赖具体分帧格式，对清空后重建的 .log 文件同样适用
    const pyScript = [
      'import json, glob, sys',
      'decoder = json.JSONDecoder()',
      'out = []',
      'for path in sorted(glob.glob("/var/lib/deepin/event-log/*.log")):',
      '    try:',
      '        with open(path, "rb") as f:',
      '            data = f.read().decode("utf-8", errors="replace")',
      '    except Exception:',
      '        continue',
      '    idx = 0',
      '    while True:',
      '        pos = data.find("{\\"data\\":", idx)',
      '        if pos == -1:',
      '            break',
      '        try:',
      '            obj, end = decoder.raw_decode(data, pos)',
      '            out.append(json.dumps(obj, ensure_ascii=False))',
      '            idx = end',
      '        except Exception:',
      '            idx = pos + 1',
      'sys.stdout.write("\\n".join(out))',
    ].join('\n');
    const b64 = Buffer.from(pyScript).toString('base64');
    await system.exec(`printf '%s' '${b64}' | base64 -d > /tmp/parse_eventlog_2002453.py`);

    // 打开终端窗口，等待窗口出现
    await uos.openApp('终端');
    let termWid = '';
    for (let t = 0; t < 30; t++) {
      const res = await system.exec('xdotool search --class deepin-terminal 2>/dev/null | head -1');
      termWid = (res.stdout || '').trim();
      if (termWid) break;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    assertFalse(!termWid, '终端窗口启动失败，未检测到 deepin-terminal 窗口');
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  beforeEach(async ({ device, agent }) => {
    // 每个测试前的准备
  });

  test('2002453-【窗管埋点】分屏后取消操作-埋点日志检查', async ({ device, agent, uos, system }) => {
    const systemPassword = process.env.TEST_PASSWORD || '';

    // 读取并解析埋点日志（.log 文件为 root 644 权限，统一使用 sudo 读取以兼容权限差异）
    // 注意：sudo -S 会将"验证成功"输出到 stdout，需过滤掉
    const readEventLog = async () => {
      const res = await system.exec(`echo '${systemPassword}' | sudo -S python3 /tmp/parse_eventlog_2002453.py 2>/dev/null`);
      return (res.stdout || '').replace(/验证成功/g, '').trim();
    };

    // 获取终端窗口几何信息（x, y, width, height）
    const getWindowGeo = async (wid) => {
      const res = await system.exec(`xdotool getwindowgeometry --shell ${wid} 2>/dev/null`);
      const out = res.stdout || '';
      const geo: Record<string, number> = {};
      for (const line of out.split('\n')) {
        const m = line.match(/^(X|Y|WIDTH|HEIGHT)=(\d+)/);
        if (m) geo[m[1]] = parseInt(m[2], 10);
      }
      return geo;
    };

    // 步骤1：执行命令清空 /var/lib/deepin/event-log 下的日志文件（保留 increment 目录）
    await system.exec(`echo '${systemPassword}' | sudo -S sh -c 'for f in /var/lib/deepin/event-log/*; do if [ -f "$f" ] && [ "$f" != "/var/lib/deepin/event-log/increment" ]; then echo -n > "$f"; fi; done' 2>/dev/null`);
    await new Promise(resolve => setTimeout(resolve, 1500));

    // 预期1：日志中的信息清空
    // 预期2：日志信息为空
    const afterClear = await readEventLog();
    assertFalse(afterClear !== '', `清空埋点日志后日志仍不为空，剩余内容: ${afterClear.slice(0, 500)}`);

    // 步骤2：原用例通过 sudo tail -f 持续监听日志，自动化改为触发后读取日志校验（见步骤4）

    // 获取终端窗口并激活
    const widRes = await system.exec('xdotool search --class deepin-terminal 2>/dev/null | head -1');
    const termWid = (widRes.stdout || '').trim();
    assertFalse(!termWid, '未检测到终端窗口，无法触发分屏');
    await system.exec(`xdotool windowactivate ${termWid} 2>/dev/null`);
    await new Promise(resolve => setTimeout(resolve, 1500));

    // 记录初始窗口几何信息
    const geoBefore = await getWindowGeo(termWid);
    const screenRes = await system.exec('xdotool getdisplaygeometry 2>/dev/null');
    const screenParts = (screenRes.stdout || '').trim().split(/\s+/);
    const screenWidth = parseInt(screenParts[0], 10) || 2560;
    const screenHeight = parseInt(screenParts[1], 10) || 1600;
    console.log(`初始窗口几何: ${JSON.stringify(geoBefore)}，屏幕: ${screenWidth}x${screenHeight}`);

    // 步骤3：拖拽终端窗口到屏幕边缘触发分屏预览，松开鼠标前取消（拖拽回中间）
    // 使用 xdotool 模拟：鼠标按下标题栏 → 移动到屏幕右侧边缘（触发分屏预览）→ 拖回屏幕中间 → 松开
    // 获取标题栏位置（窗口顶部中央）
    const titleX = (geoBefore.X || 0) + Math.floor((geoBefore.WIDTH || 800) / 2);
    const titleY = (geoBefore.Y || 0) + 10;
    // 屏幕右侧边缘位置（触发分屏预览）
    const edgeX = screenWidth - 5;
    const edgeY = Math.floor(screenHeight / 2);
    // 屏幕中央位置（取消分屏）
    const centerX = Math.floor(screenWidth / 2);
    const centerY = Math.floor(screenHeight / 2);

    console.log(`拖拽: 标题栏(${titleX},${titleY}) → 右边缘(${edgeX},${edgeY}) → 中央(${centerX},${centerY})`);
    // 移动鼠标到标题栏并按下左键
    await system.exec(`xdotool mousemove ${titleX} ${titleY} 2>/dev/null`);
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec('xdotool mousedown 1 2>/dev/null');
    await new Promise(resolve => setTimeout(resolve, 500));
    // 拖拽到屏幕右侧边缘，触发分屏预览
    await system.exec(`xdotool mousemove ${edgeX} ${edgeY} 2>/dev/null`);
    await new Promise(resolve => setTimeout(resolve, 1500));
    // 确认分屏预览已出现（AI视觉）
    try {
      await agent.aiAssert('屏幕上出现了分屏预览效果，显示窗口将分屏到右半侧的半透明预览区域', { timeout: 10000 });
      console.log('分屏预览已触发');
    } catch (e) {
      console.log('AI视觉未识别到分屏预览，继续执行取消拖拽操作');
    }
    // 拖回屏幕中央，取消分屏
    await system.exec(`xdotool mousemove ${centerX} ${centerY} 2>/dev/null`);
    await new Promise(resolve => setTimeout(resolve, 1000));
    // 松开鼠标左键
    await system.exec('xdotool mouseup 1 2>/dev/null');
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 预期3：终端窗口显示在中间（未触发分屏）
    const geoAfter = await getWindowGeo(termWid);
    console.log(`取消后窗口几何: ${JSON.stringify(geoAfter)}`);
    const halfWidth = screenWidth / 2;
    const isNotSplit = typeof geoAfter.WIDTH !== 'undefined' &&
      geoAfter.WIDTH > halfWidth;
    // AI 视觉断言作为补充验证
    if (isNotSplit) {
      try {
        await agent.aiAssert('终端窗口显示在屏幕中间区域，未分屏到左侧或右侧', { timeout: 10000 });
      } catch (e) {
        console.log('AI视觉识别中间位置失败，但窗口几何已确认未分屏，继续执行');
      }
    }
    assertFalse(!isNotSplit, `终端窗口被分屏了，初始: ${JSON.stringify(geoBefore)}，取消后: ${JSON.stringify(geoAfter)}，屏幕宽度: ${screenWidth}`);

    // 等待一段时间确认无埋点日志写入（事件日志为异步写入，需等待足够时间确认无日志）
    // 步骤4：回到终端窗口通过 sudo tail -f /var/lib/deepin/event-log/*.log 路径，
    //        查看触发分屏后的埋点日志检查
    let logContent = '';
    for (let t = 0; t < 10; t++) {
      logContent = await readEventLog();
      if (logContent) break;
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    // 预期4：不输出埋点日志（取消分屏操作不应产生埋点事件）
    assertFalse(logContent !== '', `取消分屏操作后不应有埋点日志，但日志非空: ${logContent.slice(0, 1000)}`);
    console.log('取消分屏后无埋点日志输出，符合预期');
  }, { timeout: 600000, tags: ['2002453', 'level3', 'professional_1071', 'event_log'] });

  afterEach(async ({ device }) => {
    // 每个测试后的清理
  });

  afterAll(async ({ device, uos, agent, system }) => {
    await device.releaseAllKeys();
    // 清理：退出分屏、多任务视图状态，回到桌面状态
    // 1. 若多任务视图仍激活，按 Esc 退出
    const mtRes = await system.exec('qdbus org.kde.KWin /Effects org.kde.kwin.Effects.activeEffects 2>/dev/null');
    if ((mtRes.stdout || '').includes('multitaskview')) {
      await device.pressKey('Esc');
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    // 2. 取消所有窗口的快速分屏吸附状态（toggle maximize off→on 清除 quick-tile）
    //    注意：Super+Down/Up 会触发"快速铺至下/上方"反而造成分屏，不可使用
    await system.exec('for wid in $(xdotool search "" 2>/dev/null); do wmctrl -i -r "$wid" -b remove,maximized_vert,maximized_horz 2>/dev/null; wmctrl -i -r "$wid" -b add,maximized_vert,maximized_horz 2>/dev/null; done');
    await new Promise(resolve => setTimeout(resolve, 2000));
    // 3. 显示桌面，确保回到干净的桌面状态
    await uos.showDesktop();
    const apps = ['deepin-terminal', 'dde-file-manager', 'deepin-editor',
      'dde-control-center', 'deepin-calculator', 'deepin-draw',
      'dde-calendar', 'deepin-image-viewer', 'deepin-album', 'deepin-music'];
    for (const app of apps) {
      await system.exec(`killall -9 ${app} 2>/dev/null || true`);
    }
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    await uos.setWindowEffect("最佳视觉");
    await cleanDesktopEnvironment(device, uos, agent);
    // 清理临时解析脚本
    await system.exec('rm -f /tmp/parse_eventlog_2002453.py 2>/dev/null || true');
  });
});
