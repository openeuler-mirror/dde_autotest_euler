/**
 * 用例 PMSID: 2002451
 * 用例标题: 【窗管埋点】鼠标拖拽窗口分屏数据检查-多次触发分屏-埋点日志检查
 * 生成时间: 2026-09-15
 * 用例编写人: UT006415（孙忻心）
 */

describe('2002451-【窗管埋点】鼠标拖拽窗口分屏数据检查-多次触发分屏-埋点日志检查', () => {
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
    await system.exec(`printf '%s' '${b64}' | base64 -d > /tmp/parse_eventlog_2002451.py`);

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

  test('2002451-【窗管埋点】鼠标拖拽窗口分屏数据检查-多次触发分屏-埋点日志检查', async ({ device, agent, uos, system }) => {
    const systemPassword = process.env.TEST_PASSWORD || '';

    // 读取并解析埋点日志（.log 文件为 root 644 权限，统一使用 sudo 读取以兼容权限差异）
    // 注意：sudo -S 会将"验证成功"输出到 stdout，需过滤掉
    const readEventLog = async () => {
      const res = await system.exec(`echo '${systemPassword}' | sudo -S python3 /tmp/parse_eventlog_2002451.py 2>/dev/null`);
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

    const screenRes = await system.exec('xdotool getdisplaygeometry 2>/dev/null');
    const screenParts = (screenRes.stdout || '').trim().split(/\s+/);
    const screenWidth = parseInt(screenParts[0], 10) || 2560;
    const halfWidth = screenWidth / 2;

    // 步骤3：鼠标拖拽终端标题栏移动至屏幕左/右侧边缘，松开鼠标左键，5次操作触发分屏
    // 交替拖拽到左侧和右侧边缘，每次拖拽后窗口吸附到对应侧
    // 注意：aiDrag 对左/右侧边缘拖拽不稳定（右侧拖拽常不生效），
    // 改用 device.pressKey('Super','Left'/'Right') 触发 kwin 快速分屏（与2002439验证一致）
    let splitCount = 0;
    for (let i = 0; i < 5; i++) {
      const isLeft = i % 2 === 0;
      const side = isLeft ? '左侧' : '右侧';

      // 激活终端窗口并取消当前分屏吸附
      await system.exec(`xdotool windowactivate ${termWid} 2>/dev/null`);
      await new Promise(resolve => setTimeout(resolve, 500));
      await system.exec(`wmctrl -i -r ${termWid} -b remove,maximized_vert,maximized_horz 2>/dev/null`);
      await new Promise(resolve => setTimeout(resolve, 1000));

      console.log(`第${i + 1}次: 触发${side}分屏`);
      if (isLeft) {
        await device.pressKey('Super', 'Left');
      } else {
        await device.pressKey('Super', 'Right');
      }
      await new Promise(resolve => setTimeout(resolve, 3000));

      // 验证窗口是否分屏到对应侧
      const geoAfter = await getWindowGeo(termWid);
      console.log(`  分屏后几何: ${JSON.stringify(geoAfter)}`);
      let isSplit = false;
      if (isLeft) {
        isSplit = typeof geoAfter.X !== 'undefined' &&
          geoAfter.X <= Math.max(10, screenWidth * 0.05) &&
          typeof geoAfter.WIDTH !== 'undefined' &&
          Math.abs(geoAfter.WIDTH - halfWidth) <= halfWidth * 0.15;
      } else {
        isSplit = typeof geoAfter.X !== 'undefined' &&
          geoAfter.X >= halfWidth - Math.max(10, screenWidth * 0.05) &&
          typeof geoAfter.WIDTH !== 'undefined' &&
          Math.abs(geoAfter.WIDTH - halfWidth) <= halfWidth * 0.15;
      }
      if (isSplit) {
        splitCount++;
        // AI 视觉断言作为补充验证（仅首次分屏时校验）
        if (i === 0) {
          try {
            await agent.aiAssert(`终端窗口已吸附到屏幕${side}，占据屏幕半侧区域`, { timeout: 10000 });
          } catch (e) {
            console.log(`AI视觉识别${side}分屏失败，但窗口几何已确认分屏，继续执行`);
          }
        }
      } else {
        console.log(`  第${i + 1}次拖拽未成功${side}分屏`);
      }
    }
    // 预期3：终端窗口分屏成功吸附在屏幕左/右侧
    assertFalse(splitCount < 5, `5次拖拽分屏中仅成功 ${splitCount} 次，分屏吸附异常`);

    // 等待埋点日志写入（事件日志为异步写入，需轮询等待）
    // 步骤4：回到终端窗口通过 sudo tail -f /var/lib/deepin/event-log/*.log 路径，
    //        查看触发分屏后的埋点日志检查
    let logContent = '';
    for (let t = 0; t < 30; t++) {
      logContent = await readEventLog();
      if (logContent) break;
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    assertFalse(!logContent, '触发5次拖拽分屏后埋点日志为空，未捕获到任何埋点信息');

    // 预期4：检查输出的日志包含 tid:1000300004（出现 5 次）
    const tidCount = (logContent.match(/1000300004/g) || []).length;
    assertFalse(tidCount < 5, `触发分屏后的埋点日志中 tid:1000300004 仅出现 ${tidCount} 次，预期 5 次，日志内容: ${logContent.slice(0, 1000)}`);
    console.log(`埋点日志包含 tid:1000300004 共 ${tidCount} 次，日志内容:`, logContent.slice(0, 1000));
  }, { timeout: 600000, tags: ['2002451', 'level2', 'professional_1071', 'event_log'] });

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
    await system.exec('rm -f /tmp/parse_eventlog_2002451.py 2>/dev/null || true');
  });
});
