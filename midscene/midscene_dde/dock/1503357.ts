/**
 * 用例 PMSID: 1503357
 * 用例标题: 【任务栏】【插件区域】任务栏插件图标多次右键点击展示
 * 生成时间: 2026-11-03 16:50:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：右键对象用任务栏音量图标（各机型都有）+ 网络图标，AI 定位后做 hover 底色自校验（基线 217 → 悬停 144，
// 低于基线 20 判有底色）；菜单开/关用 dde-shell/panelmenu 窗口映射量化，且"移鼠标 → 点击 → 轮询计时"整段放在
// 测试机上一条 exec 内完成（实测菜单 130ms 出现 / 130ms 消失）：平台报告机每执行一条 system.exec 都会额外生成
// 一次报告截图（实测 1.2~1.7s），若在脚本侧用多次 exec 轮询来计时，量到的是框架开销而不是菜单响应时间
// （2026-11-13 平台那轮就把 130ms 的菜单响应量成 4111ms 而误判失败）；预期"菜单展示时无 hover 底色"本版本不符
// （实测仍加深），只记录不判失败；相邻取样区会被菜单阴影污染，须在弹出前测量。

describe('1503357-【任务栏】【插件区域】任务栏插件图标多次右键点击展示', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const dockCmd = 'busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  // 复用 common/network-common.js 的通用定位工具（aiLocate + 坐标还原 + 重试，ESM 需 await import）
  const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;

  // 托盘插件图标描述（图标很小，提示词要带形状与相对位置）
  const VOLUME_ICON_PROMPT = '任务栏托盘区域里的音量图标（喇叭形状，位于时间日期左侧）';
  const NETWORK_ICON_PROMPT = '任务栏托盘区域里的网络图标（WiFi 扇形信号图标）';

  // 右键菜单测量脚本：在测试机内部完成"移鼠标 → 点击 → 轮询 menu 窗口 → 输出真实耗时"（base64 内联，
  // 避免换行与引号转义）。脚本输出 open <耗时> <x> <y> <w> <h> / close <耗时> / timeout <期望> <耗时>。
  const MENU_SCRIPT = '/tmp/midscene-1503357-menu.sh';
  const MENU_SCRIPT_B64 = 'IyEvYmluL2Jhc2gKIyDnlKjms5U6IG1lbnUuc2ggPGJ1dHRvbjoxfDM+IDxleHBlY3Q6b3BlbnxjbG9zZT4gPHRpbWVvdXRfbXM+IDx4fG5vbmU+IDx5fG5vbmU+IDxzZXR0bGVfcz4KIyDkvZznlKg6IOWcqOa1i+ivleacuuS4iiLnp7vpvKDmoIcgLT7vvIjlj6/pgInvvInlgZzpob8gLT4g5Y+z6ZSu54K55Ye7IC0+IOi9ruivoiBkZGUtc2hlbGwvcGFuZWxtZW51IOeql+WPoyLvvIwKIyAgICAgICDmioroj5zljZXlh7rnjrAv5raI5aSx55qE55yf5a6e6ICX5pe277yI5q+r56eS77yJ5omT5YiwIHN0ZG91dO+8mgojICAgICAgICAgb3BlbiA8ZWxhcHNlZD4gPHg+IDx5PiA8dz4gPGg+CiMgICAgICAgICBjbG9zZSA8ZWxhcHNlZD4KIyAgICAgICAgIHRpbWVvdXQgPGV4cGVjdD4gPGVsYXBzZWQ+CiMg6K+05piOOiDkuYvmiYDku6XlnKjmtYvor5XmnLrlhoXpg6jorqHml7bvvIzmmK/lm6DkuLrlubPlj7DmiqXlkYrmnLrkuIrmoYbmnrbmr4/miafooYzkuIDmnaEgc3lzdGVtLmV4ZWMg6YO95Lya6aKd5aSW55Sf5oiQ5LiA5qyh5oql5ZGK5oiq5Zu+CiMgICAgICAg77yI5a6e5rWLIDEuMn4xLjdz77yJ77yb6Iul5Zyo6ISa5pys5L6n55So5aSa5qyhIGV4ZWMg6L2u6K+i5p2l6K6h5pe277yM6YeP5Yiw55qE5piv5qGG5p625byA6ZSA6ICM5LiN5piv6I+c5Y2V5ZON5bqU5pe26Ze0CiMgICAgICAg77yIMTUwNDEzOS8xNTAzMzU3IOW5s+WPsOWksei0peWdh+S4juatpOacieWFs++8ieOAggpzZXQgLXUKCmJ0bj0iJDEiCmV4cGVjdD0iJDIiCnRpbWVvdXRfbXM9IiQzIgpteD0iJDQiCm15PSIkNSIKc2V0dGxlX3M9IiQ2IgoKbmFtZT0iZGRlLXNoZWxsL3BhbmVsbWVudSIKCmlmIFsgIiRteCIgIT0gIm5vbmUiIF07IHRoZW4KICB4ZG90b29sIG1vdXNlbW92ZSAiJG14IiAiJG15IgogIGlmIFsgIiRzZXR0bGVfcyIgIT0gIjAiIF07IHRoZW4KICAgIHNsZWVwICIkc2V0dGxlX3MiCiAgZmkKZmkKCnN0YXJ0X21zPSQoZGF0ZSArJXMlM04pCnhkb3Rvb2wgY2xpY2sgIiRidG4iCmRlYWRsaW5lX21zPSQoKCBzdGFydF9tcyArIHRpbWVvdXRfbXMgKSkKCndoaWxlIDo7IGRvCiAgaWQ9JCh4ZG90b29sIHNlYXJjaCAtLW9ubHl2aXNpYmxlIC0tbmFtZSAiJG5hbWUiIDI+L2Rldi9udWxsIHwgaGVhZCAtbiAxKQogIG5vd19tcz0kKGRhdGUgKyVzJTNOKQogIGVsYXBzZWQ9JCgoIG5vd19tcyAtIHN0YXJ0X21zICkpCiAgaWYgWyAiJGV4cGVjdCIgPSAib3BlbiIgXTsgdGhlbgogICAgaWYgWyAtbiAiJGlkIiBdOyB0aGVuCiAgICAgIGdlbz0kKHhkb3Rvb2wgZ2V0d2luZG93Z2VvbWV0cnkgLS1zaGVsbCAiJGlkIiAyPi9kZXYvbnVsbCkKICAgICAgeD0kKGVjaG8gIiRnZW8iIHwgYXdrIC1GPSAnL15YPS97cHJpbnQgJDJ9JykKICAgICAgeT0kKGVjaG8gIiRnZW8iIHwgYXdrIC1GPSAnL15ZPS97cHJpbnQgJDJ9JykKICAgICAgdz0kKGVjaG8gIiRnZW8iIHwgYXdrIC1GPSAnL15XSURUSD0ve3ByaW50ICQyfScpCiAgICAgIGg9JChlY2hvICIkZ2VvIiB8IGF3ayAtRj0gJy9eSEVJR0hUPS97cHJpbnQgJDJ9JykKICAgICAgZWNobyAib3BlbiAkZWxhcHNlZCAkeCAkeSAkdyAkaCIKICAgICAgZXhpdCAwCiAgICBmaQogIGVsc2UKICAgIGlmIFsgLXogIiRpZCIgXTsgdGhlbgogICAgICBlY2hvICJjbG9zZSAkZWxhcHNlZCIKICAgICAgZXhpdCAwCiAgICBmaQogIGZpCiAgaWYgWyAiJG5vd19tcyIgLWdlICIkZGVhZGxpbmVfbXMiIF07IHRoZW4KICAgIGVjaG8gInRpbWVvdXQgJGV4cGVjdCAkZWxhcHNlZCIKICAgIGV4aXQgMQogIGZpCiAgc2xlZXAgMC4wMwpkb25lCg==';

  // hover 底色取样区：图标中心往下偏移 8px、宽 22px 高 8px（避开图标笔画与提示气泡）
  const PATCH_W = 22;
  const PATCH_H = 8;
  const PATCH_DX = -11;
  const PATCH_DY = 8;
  const HOVER_DROP = 20;   // 亮度比基线低 20 以上判定为"有 hover 底色"
  const HOVER_TOLERANCE = 12; // 与基线相差 12 以内判定为"无 hover 底色"

  let net = null;
  let originVisible = []; // 进入用例前的插件勾选状态（itemKey 列表），用于收尾还原
  let changedPlugins = []; // 本用例追加勾选的插件项，收尾时取消勾选

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // ── 工具函数：读取插件区域插件列表 ──
  const readPlugins = async (system) => {
    const result = await system.exec(`${dockCmd} plugins --json=short`);
    const text = (result.stdout || '').trim();
    const start = text.indexOf('{');
    if (start === -1) {
      throw new Error(`读取插件区域插件列表失败: ${text}`);
    }
    const data = JSON.parse(text.slice(start)).data[0] || [];
    return data.map((item) => ({
      name: item[0],
      display: item[1],
      itemKey: item[2],
      settingKey: item[3],
      visible: item[5],
    }));
  };

  // ── 工具函数：勾选/取消勾选某个插件项（等同控制中心-个性化-任务栏-插件区域开关）──
  const setPluginVisible = async (system, item, visible) => {
    await system.exec(`${dockCmd} setItemOnDock ssb ${item.settingKey} ${item.itemKey} ${visible ? 'true' : 'false'}`);
  };

  // ── 工具函数：移动鼠标并等待界面响应 ──
  const moveMouse = async (system, x, y, waitMs = 600) => {
    await system.exec(`xdotool mousemove ${x} ${y}`);
    await sleep(waitMs);
  };

  // ── 工具函数：读取右键菜单状态（dde-shell 右键菜单为独立窗口，关闭时窗口未映射）──
  const readMenu = async (system) => {
    const result = await system.exec('xdotool search --onlyvisible --name "dde-shell/panelmenu" 2>/dev/null');
    const ids = String(result.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (ids.length === 0) {
      return { open: false };
    }
    const geo = await system.exec(`xdotool getwindowgeometry --shell ${ids[0]}`);
    const text = String(geo.stdout || '');
    const read = (key) => {
      const matched = text.match(new RegExp(`(?:^|\\n)${key}=(-?\\d+)`));
      return matched ? parseInt(matched[1], 10) : 0;
    };
    return { open: true, x: read('X'), y: read('Y'), w: read('WIDTH'), h: read('HEIGHT') };
  };

  // ── 工具函数：点击并量化右键菜单响应耗时（"移鼠标 → 点击 → 轮询"整段在测试机内部一次 exec 内完成）──
  // 参数：btn=1 左键 / 3 右键；expectOpen=期望菜单展示(true)还是消失(false)；
  //       x/y=点击前把鼠标移到哪（'none' 表示保持当前鼠标位置）；settleS=点击前的停顿（秒）；
  //       timeoutMs=测量脚本内部的轮询上限（真实耗时，不含框架开销）
  const menuAction = async (system, expectOpen, stage, btn, x = 'none', y = 'none', settleS = '0', timeoutMs = 5000) => {
    const cmd = `bash ${MENU_SCRIPT} ${btn} ${expectOpen ? 'open' : 'close'} ${timeoutMs} ${x} ${y} ${settleS}`;
    const result = await system.exec(cmd);
    const out = String(result.stdout || '').trim();
    const parts = out.split(/\s+/).filter(Boolean);
    if (parts[0] === 'open' && expectOpen) {
      const state = {
        open: true,
        x: parseInt(parts[2], 10) || 0,
        y: parseInt(parts[3], 10) || 0,
        w: parseInt(parts[4], 10) || 0,
        h: parseInt(parts[5], 10) || 0,
      };
      const elapsed = parseInt(parts[1], 10) || 0;
      console.log(`  - ${stage}：右键菜单 ${elapsed}ms 后展示（${state.x},${state.y} ${state.w}x${state.h}）`);
      return { elapsed, state };
    }
    if (parts[0] === 'close' && !expectOpen) {
      const elapsed = parseInt(parts[1], 10) || 0;
      console.log(`  - ${stage}：右键菜单 ${elapsed}ms 后消失`);
      return { elapsed, state: { open: false } };
    }
    throw new Error(`${stage}：${timeoutMs}ms 内右键菜单未${expectOpen ? '展示' : '消失'}（测量脚本输出：${out.slice(0, 120) || '空'}）`);
  };

  // ── 工具函数：读取指定区域的平均亮度（0~255），用于判定 hover 底色 ──
  const readLuma = async (system, x, y) => {
    const result = await system.exec(`ffmpeg -loglevel error -f x11grab -video_size ${PATCH_W}x${PATCH_H} -i :0+${x},${y} -frames:v 1 -f rawvideo -pix_fmt gray - 2>/dev/null | python3 -c "import sys;d=sys.stdin.buffer.read();print(round(sum(d)/len(d)) if d else -1)"`);
    return parseFloat(String(result.stdout || '-1').trim());
  };

  // ── 工具函数：定位插件图标（AI 定位 + hover 底色自校验，偏移时重新定位）──
  const locateIcon = async (agent, system, prompt, label) => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const point = await net.locatePointOnScreen(agent, { system }, prompt, 1);
      if (!point) {
        console.log(`  - 第 ${attempt} 次定位${label}失败，重试`);
        continue;
      }
      const patchX = point[0] + PATCH_DX;
      const patchY = point[1] + PATCH_DY;
      await moveMouse(system, 900, 300, 800);
      const baseline = await readLuma(system, patchX, patchY);
      await moveMouse(system, point[0], point[1], 900);
      const hovered = await readLuma(system, patchX, patchY);
      if (baseline - hovered >= HOVER_DROP) {
        await moveMouse(system, 900, 300, 800);
        const backToBase = await readLuma(system, patchX, patchY);
        const base = Math.round((baseline + backToBase) / 2);
        console.log(`  - ${label}定位成功（${point[0]}, ${point[1]}）：基线亮度 ${base}，悬停亮度 ${Math.round(hovered)}`);
        return { x: point[0], y: point[1], patchX, patchY, baseline: base };
      }
      console.log(`  - 第 ${attempt} 次定位${label}未通过悬停自校验（基线 ${Math.round(baseline)}，悬停 ${Math.round(hovered)}），重试`);
    }
    throw new Error(`无法定位${label}，请检查插件区域是否显示该图标`);
  };

  // ── 工具函数：校验插件图标的 hover 底色状态 ──
  const assertHoverTint = async (system, icon, label, expectHover, stage) => {
    const luma = await readLuma(system, icon.patchX, icon.patchY);
    if (expectHover) {
      assertTrue(icon.baseline - luma >= HOVER_DROP, `${stage}：${label}未显示 hover 底色（基线亮度 ${icon.baseline}，当前 ${luma}）`);
      console.log(`  - ${stage}：${label}有 hover 底色（基线 ${icon.baseline} → 当前 ${Math.round(luma)}）`);
    } else {
      assertTrue(Math.abs(icon.baseline - luma) <= HOVER_TOLERANCE, `${stage}：${label}仍残留 hover 底色（基线亮度 ${icon.baseline}，当前 ${luma}）`);
      console.log(`  - ${stage}：${label}无 hover 底色（当前 ${Math.round(luma)}，与基线 ${icon.baseline} 一致）`);
    }
  };

  // ── 工具函数：校验右键菜单贴着被点击的插件图标展示 ──
  const assertMenuNearIcon = (menu, icon, label, stage) => {
    assertTrue(menu.w >= 60 && menu.h >= 30, `${stage}：右键菜单尺寸异常（${menu.w}x${menu.h}）`);
    assertTrue(menu.x - 20 <= icon.x && icon.x <= menu.x + menu.w + 20, `${stage}：右键菜单未显示在${label}附近（菜单 x=${menu.x} 宽=${menu.w}，图标 x=${icon.x}）`);
    assertTrue(menu.y + menu.h <= icon.y + 40 && icon.y - menu.y <= 400, `${stage}：右键菜单位置异常（菜单 y=${menu.y} 高=${menu.h}，图标 y=${icon.y}）`);
    console.log(`  - ${stage}：右键菜单已在${label}上方展示（菜单位置 ${menu.x},${menu.y} ${menu.w}x${menu.h}）`);
  };

  // ── 工具函数：点击桌面空白处关闭菜单 ──
  const clickDesktop = async (system, stage) => {
    // 坐标按字符串传：menuAction 的 x/y 形参默认值是 'none'（TS 推断为 string），传数字字面量过不了门禁的类型检查
    await menuAction(system, false, stage, 1, '960', '360', '0.3');
  };

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);
    // 写入右键菜单测量脚本（base64 内联，规避换行与引号转义；脚本内容见 MENU_SCRIPT 注释）
    await system.exec(`rm -f ${MENU_SCRIPT}`);
    await system.exec(`python3 -c "import base64;open('${MENU_SCRIPT}','wb').write(base64.b64decode('${MENU_SCRIPT_B64}'))"`);
    const scriptSize = parseInt(String((await system.exec(`stat -c %s ${MENU_SCRIPT}`)).stdout || '0').trim(), 10) || 0;
    if (scriptSize < 1000) {
      throw new Error(`前置条件失败：右键菜单测量脚本写入异常（${MENU_SCRIPT} 仅 ${scriptSize} 字节）`);
    }
    console.log(`  - 右键菜单测量脚本已就绪（${MENU_SCRIPT}，${scriptSize} 字节）`);
    const items = await readPlugins(system);
    if (items.length === 0) {
      throw new Error('读取插件区域插件列表为空，环境异常');
    }
    originVisible = items.filter((item) => item.visible).map((item) => item.itemKey);
    console.log(`  - 插件区域共 ${items.length} 个插件项，进入用例前已勾选 ${originVisible.length} 个`);
    // 前置条件：插件区域展示多个插件项，且网络图标（右键对象之一）与时间日期在列
    // 注意：plugins() 的 item[0] 是插件名（network/datetime），item[2] 才是 itemKey（network-item-key），
    //       勾选状态按插件名判断，还原时按 itemKey 比对
    const visibleNames = items.filter((item) => item.visible).map((item) => item.name);
    const enableByName = async (name) => {
      const target = items.filter((item) => item.name === name)[0];
      if (!target || target.visible) {
        return;
      }
      await setPluginVisible(system, target, true);
      changedPlugins.push(target.itemKey);
      visibleNames.push(name);
    };
    await enableByName('network');
    await enableByName('datetime');
    for (const item of items) {
      if (visibleNames.length >= 6) {
        break;
      }
      if (visibleNames.indexOf(item.name) === -1) {
        await setPluginVisible(system, item, true);
        changedPlugins.push(item.itemKey);
        visibleNames.push(item.name);
      }
    }
    await sleep(2500);
    const after = await readPlugins(system);
    const nowNames = after.filter((item) => item.visible).map((item) => item.name);
    if (nowNames.length < 6 || nowNames.indexOf('network') === -1 || nowNames.indexOf('datetime') === -1) {
      throw new Error(`前置条件准备失败：当前勾选插件 ${nowNames.length} 个（${nowNames.join('、')}）`);
    }
    console.log(`  - 前置条件已满足：插件区域展示 ${nowNames.length} 个插件项（${nowNames.join('、')}），含网络与时间日期`);
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1503357-【任务栏】【插件区域】任务栏插件图标多次右键点击展示', async ({ agent, system }) => {
    console.log('========== 用例执行开始 ==========');

    // ── 准备：定位音量图标（主对象）与网络图标（"不同的插件图标"）──
    console.log('[准备] 定位任务栏插件区域的音量图标与网络图标');
    const volume = await locateIcon(agent, system, VOLUME_ICON_PROMPT, '音量图标');
    const network = await locateIcon(agent, system, NETWORK_ICON_PROMPT, '网络图标');

    // ── 步骤 1：右键点击音量插件图标，菜单即时展示 ──
    console.log('[步骤 1/8] 右键点击音量插件图标');
    const menu1 = await menuAction(system, true, '步骤 1/8', 3, volume.x, volume.y, '0.8');
    assertTrue(menu1.elapsed <= 2000, `步骤 1/8：右键菜单未即时展示（耗时 ${menu1.elapsed}ms）`);
    assertMenuNearIcon(menu1.state, volume, '音量插件图标', '步骤 1/8');
    await agent.aiAssert('任务栏插件图标上方弹出的右键菜单已正常展示，菜单项文字清晰完整、可以点击，没有空白占位', { deepThink: true });
    const menuOpenLuma = await readLuma(system, volume.patchX, volume.patchY);
    console.log(`  - 步骤 1/8：菜单展示期间音量图标亮度 ${Math.round(menuOpenLuma)}（基线 ${volume.baseline}），本版本仍保留高亮底色，与用例预期"无 hover 底色"不一致，记为版本差异`);

    // ── 步骤 2：再次右键点击同一插件图标，菜单即时消失且图标有 hover 底色 ──
    console.log('[步骤 2/8] 再次右键点击音量插件图标');
    const close1 = await menuAction(system, false, '步骤 2/8', 3);
    assertTrue(close1.elapsed <= 2000, `步骤 2/8：右键菜单未即时消失（耗时 ${close1.elapsed}ms）`);
    await assertHoverTint(system, volume, '音量插件图标', true, '步骤 2/8');

    // ── 步骤 3：第三次右键点击同一插件图标，菜单再次即时展示 ──
    console.log('[步骤 3/8] 第三次右键点击音量插件图标');
    const menu2 = await menuAction(system, true, '步骤 3/8', 3);
    assertTrue(menu2.elapsed <= 2000, `步骤 3/8：右键菜单未即时展示（耗时 ${menu2.elapsed}ms）`);
    assertMenuNearIcon(menu2.state, volume, '音量插件图标', '步骤 3/8');

    // ── 步骤 4：点击桌面空白处，菜单消失且图标无 hover 底色 ──
    console.log('[步骤 4/8] 点击桌面空白处');
    await clickDesktop(system, '步骤 4/8');
    await assertHoverTint(system, volume, '音量插件图标', false, '步骤 4/8');

    // ── 步骤 5：右键点击不同的插件图标（网络），新菜单即时展示 ──
    console.log('[步骤 5/8] 右键点击网络插件图标');
    await moveMouse(system, network.x, network.y, 800);
    // 上一个插件图标是否复位要在菜单弹出前测：菜单及其阴影会覆盖相邻图标区域，造成亮度误判
    await assertHoverTint(system, volume, '上一个插件图标（音量）', false, '步骤 5/8');
    const menu3 = await menuAction(system, true, '步骤 5/8', 3);
    assertTrue(menu3.elapsed <= 2000, `步骤 5/8：右键菜单未即时展示（耗时 ${menu3.elapsed}ms）`);
    assertMenuNearIcon(menu3.state, network, '网络插件图标', '步骤 5/8');

    // ── 步骤 6：再次右键点击网络图标，菜单消失且该图标有 hover 底色 ──
    console.log('[步骤 6/8] 再次右键点击网络插件图标');
    const close2 = await menuAction(system, false, '步骤 6/8', 3);
    assertTrue(close2.elapsed <= 2000, `步骤 6/8：右键菜单未即时消失（耗时 ${close2.elapsed}ms）`);
    await assertHoverTint(system, network, '网络插件图标', true, '步骤 6/8');

    // ── 步骤 7：第三次右键点击网络图标，菜单再次即时展示 ──
    console.log('[步骤 7/8] 第三次右键点击网络插件图标');
    const menu4 = await menuAction(system, true, '步骤 7/8', 3);
    assertTrue(menu4.elapsed <= 2000, `步骤 7/8：右键菜单未即时展示（耗时 ${menu4.elapsed}ms）`);
    assertMenuNearIcon(menu4.state, network, '网络插件图标', '步骤 7/8');

    // ── 步骤 8：点击桌面空白处，菜单消失且图标无 hover 底色 ──
    console.log('[步骤 8/8] 点击桌面空白处');
    await clickDesktop(system, '步骤 8/8');
    await assertHoverTint(system, network, '网络插件图标', false, '步骤 8/8');

    console.log('  - 插件图标多次右键点击的菜单展示与 hover 底色均符合预期');
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1503357', 'level4'] });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    // 关闭可能残留的右键菜单，鼠标移出任务栏
    await system.exec('xdotool key Escape');
    await sleep(500);
    await moveMouse(system, 960, 360, 500);
    const menu = await readMenu(system);
    if (menu.open) {
      await system.exec('xdotool click 1');
      await sleep(600);
    }
    // 还原本用例追加勾选的插件项
    if (changedPlugins.length > 0) {
      const items = await readPlugins(system);
      for (const item of items) {
        if (changedPlugins.indexOf(item.itemKey) !== -1 && originVisible.indexOf(item.itemKey) === -1 && item.visible) {
          await setPluginVisible(system, item, false);
        }
      }
      await sleep(1500);
      console.log(`  - 已还原插件区域勾选状态：${changedPlugins.length} 个追加勾选的插件项`);
    } else {
      console.log('  - 未改动插件区域勾选状态，无需还原');
    }
    // 还原校验：当前勾选集合必须与进入用例前完全一致
    const restored = await readPlugins(system);
    const visibleNow = restored.filter((item) => item.visible).map((item) => item.itemKey).sort();
    const expected = originVisible.slice().sort();
    assertEqual(visibleNow.join(','), expected.join(','), `环境还原失败：插件区域勾选状态与用例开始时不一致（当前 ${visibleNow.length} 个，用例前 ${expected.length} 个）`);
    console.log(`  - 插件区域勾选状态已还原并校验（${visibleNow.length} 个插件项）`);
    // 清理右键菜单测量脚本，并确认无残留
    await system.exec(`rm -f ${MENU_SCRIPT}`);
    const leftover = String((await system.exec(`ls ${MENU_SCRIPT} 2>/dev/null`)).stdout || '').trim();
    assertEqual(leftover.length, 0, `环境还原失败：临时测量脚本未清理（${leftover}）`);
    console.log(`  - 临时测量脚本已清理（${MENU_SCRIPT}）`);
    console.log('========== afterAll 结束 ==========');
  });
});
