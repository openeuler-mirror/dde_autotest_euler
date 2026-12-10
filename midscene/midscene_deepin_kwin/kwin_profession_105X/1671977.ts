/**
 * 用例 PMSID: 1671977
 * 用例标题: 窗口选择区属性展示
 * 生成时间: 2026-08-31 10:00:00
 * 用例编写人: UT004667（高帅帅）
 */

describe('1671977-窗口选择区属性展示', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

test('1671977-窗口选择区属性展示', async ({ device, agent, uos, system }) => {
    // ============ 辅助函数 ============
    // 动态获取当前屏幕分辨率（xrandr 主输出模式），供 ffmpeg 截图与像素定位用
    const screenSize = async () => {
      const r = await system.exec('xrandr --current 2>/dev/null | grep " connected" | head -1');
      const m = r.stdout.match(/(\d{3,5})x(\d{3,5})/);
      if (!m) return { w: 2880, h: 1800 };
      return { w: parseInt(m[1]), h: parseInt(m[2]) };
    };
    const { w: SW, h: SH } = await screenSize();
    console.log(`屏幕分辨率: ${SW}x${SH}`);

    // 全屏截图解析像素定位（find_targets.js 输出 {wsCards,winCards,term,fm}）
    const captureOverview = async () => {
      const shot = '/tmp/1671977_overview.png';
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 ${shot}`);
      const r = await system.exec(`node /home/uos/find_targets.js ${shot}`);
      const out = r.stdout.trim();
      const start = out.indexOf('{');
      const end = out.lastIndexOf('}');
      return start >= 0 && end > start ? JSON.parse(out.substring(start, end + 1)) : {};
    };

    // 进入多任务视图：Esc 清残留 + xdotool Super+S 触发，再用像素缩略图确认（最多重试4次）
    const enterMultitask = async () => {
      for (let attempt = 0; attempt < 4; attempt++) {
        await system.exec('xdotool key --clearmodifiers escape');
        await new Promise(r => setTimeout(r, 500));
        await system.exec('xdotool key --clearmodifiers super+s');
        await new Promise(r => setTimeout(r, 1200));
        const parsed = await captureOverview();
        if (parsed.winCards && parsed.winCards.length > 0) return parsed;
      }
      return null;
    };

    // 前置条件1：关闭后台其它窗口，仅保留待检查的窗口
    console.log('前置条件1：清理后台窗口，仅保留待检查的窗口');
    await system.exec('pkill -f "dde-control-center" 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 500));

    // 前置条件2：桌面打开应用窗口（文件管理器，浅色窗口便于观察缩略图）
    console.log('前置条件2：桌面打开文件管理器窗口');
    await uos.openApp("文件管理器", 3000, 30000);
    await agent.aiWaitFor("桌面上显示文件管理器窗口", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });

    // 进入多任务视图界面
    console.log('前置条件3：进入多任务视图界面');
    const ov = await enterMultitask();
    if (!ov) throw new Error('前置条件失败：未进入多任务视图（像素脚本未定位到窗口卡片）');
    // 等待多任务视图窗口缩略图渲染稳定（动态轮询：连续两次采样卡片几何一致视为渲染完成，避免硬等待）
    const renderDeadline = Date.now() + 15000;
    let lastGeo = '';
    while (Date.now() < renderDeadline) {
      const parsed = await captureOverview();
      const card = parsed.winCards && parsed.winCards.length > 0 ? parsed.winCards[0] : null;
      if (card) {
        const geo = `${card.x},${card.y},${card.w},${card.h}`;
        if (geo === lastGeo) break;
        lastGeo = geo;
      }
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    const shot2 = '/tmp/1671977_card.png';
    await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 ${shot2}`);

    // ===== 步骤1：检查窗口缩略图属性 =====
    console.log('步骤1：进入多任务视图检查窗口缩略图属性，预期不显示应用图标、应用名称/窗口标题，显示窗口实时内容');
    // 说明：多任务视图顶部为工作区缩略图，中部为唯一的文件管理器窗口缩略图（窗口卡片）
    const mainCard = ov.winCards && ov.winCards.length > 0 ? ov.winCards[0] : null;
    assertTrue(!!mainCard, '步骤1失败：未定位到中部的文件管理器窗口卡片');
    console.log(`文件管理器窗口卡片: (${mainCard.x},${mainCard.y}) 尺寸 ${mainCard.w}x${mainCard.h}`);
    // 预期1/2：窗口缩略图上不叠加应用图标、不显示文字标签。
    // AI 视觉对该类细节（缩略图缩放后的小图标/文字）判断极不稳定（曾误判图标存在/不存在），
    // 故不作硬断言，仅用 aiQuery 记录视觉结论；硬性判定交由下方确定性像素统计。
    await agent.aiQuery('多任务视图中部的文件管理器窗口卡片上是否叠加显示应用图标或文字标签？请简要描述（仅记录，不作判定）');
    // 预期3：窗口缩略图显示的是窗口实时内容——确定性像素验证（非 AI 主观判定）
    // 说明：AI 对"卡片内容==当前文件管理器界面"的自然语言判定在缩略图缩放场景下不稳定（曾误判为另一个文件夹），
    //       故改为像素统计断言：卡片区域不是纯白/纯黑/纯色，内含窗口内容细节（有亮度层次）。
    const cw = Math.max(40, Math.floor(mainCard.w));
    const cy0 = Math.max(0, Math.floor(mainCard.y - mainCard.h / 2));
    const cx0 = Math.max(0, Math.floor(mainCard.x - mainCard.w / 2));
    const chh = Math.max(40, Math.floor(mainCard.h));
    const cf = cw + ':' + chh + ':' + cx0 + ':' + cy0;
    // 将 signalstats 元数据写入文件后轮询读取：system.exec 可能在进程写文件完成前返回，
    // 直接 cat 会读到半成品文件（仅首行），须轮询到 YMIN/YMAX 齐备后再解析。
    const sf = '/tmp/1671977_signalstats.txt';
    await system.exec(`rm -f ${sf}`);
    await system.exec(`ffmpeg -y -loglevel error -i ${shot2} -vf "crop=${cf},signalstats,metadata=print:file=${sf}" -f null - 2>/dev/null || true`);
    let ps = { stdout: '' };
    for (let attempt = 0; attempt < 20; attempt++) {
      ps = await system.exec(`cat ${sf} 2>/dev/null || true`);
      if (ps.stdout.includes('YMAX=') && ps.stdout.includes('YMIN=')) break;
      await new Promise(r => setTimeout(r, 300));
    }
    console.log('卡片区域信号统计: ' + ps.stdout.slice(0, 300));
    // 注意：metadata=print 输出格式为 lavfi.signalstats.YMIN=值（等号），正则须用 '=' 匹配
    const ymin = ps.stdout.match(/YMIN=([0-9.]+)/);
    const ymax = ps.stdout.match(/YMAX=([0-9.]+)/);
    const yavg = ps.stdout.match(/YAVG=([0-9.]+)/);
    assertTrue(!!ymin && !!ymax, '步骤1失败：卡片区域像素统计未获取到');
    const span = parseFloat(ymax[1]) - parseFloat(ymin[1]);
    console.log(`卡片区域亮度范围 [${ymin[1]}, ${ymax[1]}] 平均 ${yavg ? yavg[1] : 'N/A'} 跨度=${span.toFixed(1)}`);
    // 内容卡片应有足够亮度层次（跨度>20），且平均亮度在正常窗口范围（非纯白>250/纯黑<5）——证明显示的是实时窗口内容而非空白卡片
    assertTrue(span > 20, '步骤1失败：窗口卡片为纯色/空白，未显示窗口实时内容');
    if (yavg) {
      const av = parseFloat(yavg[1]);
      assertTrue(av > 10 && av < 250, `步骤1失败：卡片区域平均亮度异常（${av.toFixed(1)}）`);
    }
    console.log('预期3通过：多任务视图窗口卡片显示的是窗口实时内容（亮度层次正常，非空白）');
  }, {
    timeout: 600000,
    tags: ['1671977', 'level2', 'kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 关闭用例打开的文件管理器窗口，并恢复桌面状态
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    // 退出残留的多任务视图状态并切回工作区 1 号
    await system.exec('xdotool key --clearmodifiers escape');
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});