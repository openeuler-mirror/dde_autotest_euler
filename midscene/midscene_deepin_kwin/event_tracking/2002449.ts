/**
 * 用例 PMSID: 2002449
 * 用例标题: 【窗管埋点】快速重复多次触发多任务视图-埋点日志检查
 * 生成时间: 2026-09-15
 * 用例编写人: UT006415（孙忻心）
 */

describe('2002449-【窗管埋点】快速重复多次触发多任务视图-埋点日志检查', () => {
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
    await system.exec(`printf '%s' '${b64}' | base64 -d > /tmp/parse_eventlog_2002449.py`);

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

  test('2002449-【窗管埋点】快速重复多次触发多任务视图-埋点日志检查', async ({ device, agent, uos, system }) => {
    const systemPassword = process.env.TEST_PASSWORD || '';

    // 读取并解析埋点日志（.log 文件为 root 644 权限，统一使用 sudo 读取以兼容权限差异）
    // 注意：sudo -S 会将"验证成功"输出到 stdout，需过滤掉
    const readEventLog = async () => {
      const res = await system.exec(`echo '${systemPassword}' | sudo -S python3 /tmp/parse_eventlog_2002449.py 2>/dev/null`);
      return (res.stdout || '').replace(/验证成功/g, '').trim();
    };

    // 通过 KWin DBus 检测多任务视图特效是否激活（比 AI 视觉识别更可靠）
    // 进入多任务视图时 activeEffects 列表会包含 "multitaskview"，退出后消失
    const isMultitaskViewActive = async () => {
      const res = await system.exec('qdbus org.kde.KWin /Effects org.kde.kwin.Effects.activeEffects 2>/dev/null');
      return (res.stdout || '').includes('multitaskview');
    };

    // 步骤1：执行命令清空 /var/lib/deepin/event-log 下的日志文件（保留 increment 目录）
    await system.exec(`echo '${systemPassword}' | sudo -S sh -c 'for f in /var/lib/deepin/event-log/*; do if [ -f "$f" ] && [ "$f" != "/var/lib/deepin/event-log/increment" ]; then echo -n > "$f"; fi; done' 2>/dev/null`);
    await new Promise(resolve => setTimeout(resolve, 1500));

    // 预期1：日志中的信息清空
    // 预期2：日志信息为空
    const afterClear = await readEventLog();
    assertFalse(afterClear !== '', `清空埋点日志后日志仍不为空，剩余内容: ${afterClear.slice(0, 500)}`);

    // 步骤2：原用例通过 sudo tail -f 持续监听日志，自动化改为触发后读取日志校验（见步骤4）

    // 步骤3：连续快速按下 Super+S 快捷键 5 次（打开-关闭循环）
    // 每次按下 Super+S 打开多任务视图，再次按下关闭；连续 5 次快速循环
    let openCloseCount = 0;
    for (let i = 0; i < 5; i++) {
      // 按下 Super+S 打开多任务视图
      await device.pressKey('Super', 'S');
      // 等待多任务视图特效激活
      let entered = false;
      for (let t = 0; t < 15; t++) {
        if (await isMultitaskViewActive()) {
          entered = true;
          // AI 视觉断言作为补充验证（仅首次展开时校验，避免拖慢循环）
          if (i === 0) {
            try {
              await agent.aiAssert('多任务视图已展开，显示当前窗口缩略图', { timeout: 10000 });
            } catch (e) {
              console.log('AI视觉识别多任务视图失败，继续执行');
            }
          }
          break;
        }
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      // 再次按下 Super+S 关闭多任务视图
      await device.pressKey('Super', 'S');
      // 等待多任务视图特效关闭
      let exited = false;
      for (let t = 0; t < 15; t++) {
        if (!(await isMultitaskViewActive())) {
          exited = true;
          break;
        }
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      if (entered && exited) {
        openCloseCount++;
      }
      console.log(`第${i + 1}次 Super+S 循环: 进入=${entered}, 退出=${exited}, 累计成功=${openCloseCount}`);
    }
    // 预期3：5 次打开关闭多任务视图正常
    assertFalse(openCloseCount < 5, `5次 Super+S 打开-关闭循环中仅成功 ${openCloseCount} 次，多任务视图切换异常`);

    // 等待埋点日志写入（事件日志为异步写入，需轮询等待）
    // 步骤4：回到终端窗口通过 sudo tail -f /var/lib/deepin/event-log/*.log 路径，
    //        查看触发多任务视图后的埋点日志检查
    let logContent = '';
    for (let t = 0; t < 30; t++) {
      logContent = await readEventLog();
      if (logContent) break;
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    assertFalse(!logContent, '触发5次多任务视图后埋点日志为空，未捕获到任何埋点信息');

    // 预期4：检查输出的日志包含 tid:1000300000（出现 5 次）
    const tidCount = (logContent.match(/1000300000/g) || []).length;
    assertFalse(tidCount < 5, `触发多任务视图后的埋点日志中 tid:1000300000 仅出现 ${tidCount} 次，预期 5 次，日志内容: ${logContent.slice(0, 1000)}`);
    console.log(`埋点日志包含 tid:1000300000 共 ${tidCount} 次，日志内容:`, logContent.slice(0, 1000));
  }, { timeout: 600000, tags: ['2002449', 'level4', 'professional_1071', 'event_log'] });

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
    await system.exec('rm -f /tmp/parse_eventlog_2002449.py 2>/dev/null || true');
  });
});
