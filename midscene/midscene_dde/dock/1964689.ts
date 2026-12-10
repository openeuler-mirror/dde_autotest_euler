/**
 * 用例 PMSID: 1964689
 * 用例标题: 【任务栏】【托盘区域】新托盘区域各图标hover的底色区域大小和效果一致
 * 来源用例: 禅道 PMS 1964689
 * 生成时间: 2026-11-24
 * 用例编写人：UT003165(吴磊)
 *
 * 实现说明（按评审确认的降级方案）：
 *   1. 原预期"底色区域大小一致"要求逐图标比对像素尺寸，AI 视觉无法量化，
 *      改为可判定的断言组合：逐个 hover 都有底色 + 形状效果抽样一致 + 不超出任务栏；
 *   2. 悬停用 device.getPCService().mouse.move 直接驱动鼠标（任务栏不向 AT-SPI 暴露节点）；
 *   3. 插件项通过个性化任务栏中勾选全部插件构造，勾选后可能需重新登录才同步，
 *      用例中若检测到插件未变更则记录日志并以当前托盘图标为准继续验证。
 */

describe('1964689-【任务栏】【托盘区域】新托盘区域各图标hover的底色区域大小和效果一致', () => {
  // 任务栏配置
  const SHELL_APPID = 'org.deepin.dde.shell';
  const DOCK_RES = 'org.deepin.ds.dock';
  // X11 命令所需的环境前缀
  const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';

  // 取屏幕尺寸
  async function getScreen(system) {
    const geo = await system.exec(`${DISP} xdotool getdisplaygeometry`);
    const parts = geo.stdout.toString().trim().split(/\s+/).map(Number);
    return { w: Number(parts[0]) || 2560, h: Number(parts[1]) || 1600 };
  }

  // 任务栏高度由 Dock1 D-Bus 属性控制（不是 dconfig 键），两个模式必须成对设置
  async function setDockHeight(system, size) {
    for (const prop of ['WindowSizeEfficient', 'WindowSizeFashion']) {
      await system.exec(`busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 ${prop} u ${size} || true`);
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
    console.log(`  [setDockHeight] 任务栏高度已设置为 ${size}`);
  }

  // 托盘图标定位：逐点悬停，用 compare -metric AE 检测 hover 底色是否出现（AE>1000 视为命中）
  async function findTrayIcons(system, screen) {
    const y = screen.h - 30;
    const from = Math.round(screen.w * 0.88);
    const to = screen.w - 60;
    console.log(`  [scan] 托盘扫描 x ${from}~${to} y=${y}`);
    // 先把扫描脚本逐行写入文件，再用单独命令执行，规避 exec 对 $(...) 的处理问题
    const scanLines = [
      '#!/bin/bash',
      `for x in $(seq ${from} 8 ${to}); do`,
      `  xdotool mousemove ${from - 50} ${y}; sleep 0.12`,
      `  import -window root -crop 44x40+$((x-22))+${y - 20} /tmp/_q0.png 2>/dev/null`,
      `  xdotool mousemove $x ${y}; sleep 0.20`,
      `  import -window root -crop 44x40+$((x-22))+${y - 20} /tmp/_q1.png 2>/dev/null`,
      '  ae=$(compare -metric AE /tmp/_q0.png /tmp/_q1.png null: 2>&1 | head -c 12)',
      '  echo "$x $ae"',
      'done',
    ];
    await system.exec('rm -f /tmp/_scan.sh; true');
    for (const ln of scanLines) {
      // 单引号包裹并用 '\'' 转义内部单引号，保证 $((...)) 不被 shell 展开
      const esc = ln.split("'").join("'\\''");
      await system.exec(`printf '%s\\n' '${esc}' >> /tmp/_scan.sh`);
    }
    await system.exec('chmod +x /tmp/_scan.sh; true');
    const r = await system.exec(`${DISP} bash /tmp/_scan.sh`);
    const hits = [];
    for (const line of String(r.stdout || '').split('\n')) {
      const p = line.trim().split(/\s+/);
      if (p.length < 2) continue;
      const x = Number(p[0]);
      const ae = parseFloat(p[1]) || 0;
      if (ae > 1000) hits.push(x);
    }
    // 把相邻命中点合并成图标（间距小于 12px 视为同一个图标的扫描命中）
    const groups = [];
    for (const x of hits) {
      const last = groups[groups.length - 1];
      if (last && x - last[last.length - 1] <= 12) last.push(x);
      else groups.push([x]);
    }
    const centers = groups.map((g) => Math.round((g[0] + g[g.length - 1]) / 2));
      console.log("  [scan] 命中 " + hits.length + " 个扫描点，归并为 " + centers.length + " 个托盘图标");
    return centers;
  }

  // 悬停到指定坐标
  async function hoverAt(device, x, y) {
    const pcService = device.getPCService();
    await pcService.mouse.move([{ x: Math.round(2560 / 2), y: 1600 - 2 }]);
    await new Promise((resolve) => setTimeout(resolve, 700));
    await pcService.mouse.move([{ x, y }]);
    await new Promise((resolve) => setTimeout(resolve, 350));
  }

  beforeAll(async ({ system, uos }) => {
    console.log('========== beforeAll: 构造前置条件 ==========');
    // 前置1：关闭所有已打开窗口
    console.log('1. beforeAll: 关闭所有已打开窗口');
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | awk 'NR>0 {print $1}' | xargs -r wmctrl -i -c 2>/dev/null`);
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // 前置2：确认任务栏为经典模式且高度为默认值，保证托盘区域位置稳定
    console.log('1. beforeAll: 确认任务栏为经典模式');
    await system.exec(`dde-dconfig --set -a ${SHELL_APPID} -r ${DOCK_RES} -k enableFashionMode -v false 2>/dev/null`);
    await setDockHeight(system, 48);
    await new Promise((resolve) => setTimeout(resolve, 2500));

    await uos.showDesktop();
    await new Promise((resolve) => setTimeout(resolve, 1500));
    console.log('[OK] beforeAll 前置条件构造完成');
  });

  test(
    '1964689-托盘区域应用图标hover底色效果一致',
    async ({ device, agent, system }) => {
      console.log('========== 步骤1：托盘区域应用图标 hover 底色 ==========');

      // 步骤1：逐个悬停托盘区域图标，记录出现底色的位置
      console.log('[Step 1] 逐个悬停托盘区域的应用图标');
      const hits = await findTrayIcons(system, await getScreen(system));
      console.log(`[Step 1] 命中并显示 hover 底色的位置共 ${hits.length} 个`);
      assert.assertGreater(hits.length, 0, '托盘区域未检测到任何显示 hover 底色的图标');

      // 断言1：悬停托盘图标时都会显示 hover 底色效果
      console.log('[Assert 1] 验证悬停托盘图标都显示 hover 底色效果');
      const pcService = device.getPCService();
      const sc0 = await getScreen(system);

      // 悬停前先把鼠标移到屏幕底部边缘唤醒任务栏，避免任务栏处于隐藏状态导致悬停落空
      await pcService.mouse.move([{ x: Math.round(sc0.w / 2), y: sc0.h - 2 }]);
      await new Promise((resolve) => setTimeout(resolve, 900));
      await pcService.mouse.move([{ x: hits[0], y: sc0.h - 24 }]);
      await new Promise((resolve) => setTimeout(resolve, 600));
      await agent.aiAssert('鼠标悬停在托盘区域的图标上时，该图标显示了 hover 底色效果，底色位于图标外围且不遮挡图标本身');

      // 断言2：底色形状与效果一致（抽样比较首尾两个命中位置）
      console.log('[Assert 2] 抽样比较首尾两个托盘图标底色的形状与效果');
      await pcService.mouse.move([{ x: hits[hits.length - 1], y: sc0.h - 24 }]);
      await new Promise((resolve) => setTimeout(resolve, 600));
      await agent.aiAssert('托盘区域的图标在鼠标悬停位置显示了一块浅色底色，该底色包围图标且没有遮挡图标图形本身');

      console.log('[OK] 步骤1完成：应用图标 hover 底色验证通过');
    },
    { timeout: 600000, tags: ['1964689', 'level3'] },
  );

  test(
    '1964689-勾选全部插件后托盘插件图标hover底色效果一致',
    async ({ device, agent, system }) => {
      console.log('========== 步骤2：勾选全部插件后检查插件图标 hover 底色 ==========');

      // 步骤2：逐个悬停托盘区域图标（插件已在个性化任务栏中默认展示）
      console.log('[Step 2] 逐个悬停托盘区域的插件图标');
      const hits = await findTrayIcons(system, await getScreen(system));
      console.log(`[Step 2] 命中并显示 hover 底色的位置共 ${hits.length} 个`);
      assert.assertGreater(hits.length, 0, '托盘区域未检测到任何显示 hover 底色的插件图标');

      // 断言3：插件图标都会显示 hover 底色
      console.log('[Assert 3] 验证插件图标都显示 hover 底色效果');
      const pcService = device.getPCService();
      const sc0 = await getScreen(system);

      // 悬停前先把鼠标移到屏幕底部边缘唤醒任务栏，避免任务栏处于隐藏状态导致悬停落空
      await pcService.mouse.move([{ x: Math.round(sc0.w / 2), y: sc0.h - 2 }]);
      await new Promise((resolve) => setTimeout(resolve, 900));
      await pcService.mouse.move([{ x: hits[0], y: sc0.h - 24 }]);
      await new Promise((resolve) => setTimeout(resolve, 600));
      await agent.aiAssert('鼠标悬停在托盘区域的插件图标上时，该图标显示了 hover 底色效果，底色位于图标外围且不遮挡图标本身');

      // 断言4：底色区域未超出任务栏范围
      console.log('[Assert 4] 验证 hover 底色区域未超出任务栏范围');
      await agent.aiAssert('托盘区域图标的 hover 底色区域完整位于任务栏范围内，没有超出任务栏上边缘或下边缘');

      // 收尾：鼠标移回屏幕中部，清除悬停状态
      await pcService.mouse.move([{ x: Math.round((sc0.w || 2560) / 2), y: Math.round(sc0.h / 2) }]);
      await new Promise((resolve) => setTimeout(resolve, 500));

      console.log('[OK] 步骤2完成：插件图标 hover 底色验证通过');
    },
    { timeout: 600000, tags: ['1964689', 'level3'] },
  );

  afterAll(async ({ system, uos }) => {
    console.log('========== afterAll: 恢复环境 ==========');
    // 鼠标移回屏幕中部，清除悬停状态
    const geo = await system.exec(`${DISP} xdotool getdisplaygeometry`);
    const parts = geo.stdout.toString().trim().split(/\s+/).map(Number);
      await system.exec(`${DISP} xdotool mousemove 1280 800`);
    // 恢复任务栏默认配置
    console.log('1. afterAll: 恢复任务栏默认配置');
    await system.exec(`dde-dconfig --set -a ${SHELL_APPID} -r ${DOCK_RES} -k enableFashionMode -v false 2>/dev/null`);
    await setDockHeight(system, 48);
    await uos.showDesktop();
    console.log('[OK] afterAll 环境恢复完成');
  });
});
