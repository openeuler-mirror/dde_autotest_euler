/**
 * 用例 PMSID: 1504023
 * 用例标题: 【任务栏】【快捷面板】快捷面板插件图标操作-拖动图标可移入到任务栏插件区的指定位置
 * 生成时间: 2026-11-02
 * 用例编写人: UT001707（陈慧）
 */

const CLEANUP_DBUS = () => `
  busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dde-bluetooth' 0 2>/dev/null;
  busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dde-eyecomfort' 0 2>/dev/null;
  busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dde-monitor' 0 2>/dev/null;
  busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dde-brightness' 0 2>/dev/null;
  busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'notification' 0 2>/dev/null;
  exit 0
`;

// 🔑 用户指定的有效 drop zone（任务栏插件区域左侧）
const DROP_X = 1718;
const DROP_Y = 1044;

// 4 个插件的起点坐标（来自 2026-11-02 两次跑测 PCDevice 真实输出，物理坐标）
const PLUGINS = [
  {
    name: '蓝牙',
    desc: '蓝牙形状',
    x: 1817, y: 576,   // v3 Step1 蓝牙起点 → 已验证成功拖到任务栏
  },
  {
    name: '护眼模式',
    desc: '眼睛形状的护眼模式',
    x: 1682, y: 649,   // v3 Step2 护眼起点（之前因终点错了没成功）
  },
  {
    name: '系统监视器',
    desc: '心电图形状的系统监视器',
    x: 1628, y: 784,   // 来自 1504015 PCDevice 日志
  },
  {
    name: '亮度',
    desc: '和亮度调节相关的',
    x: 1751, y: 855,   // 来自 1504015 PCDevice 日志
  },
];

describe('1504023-拖拽4个插件到任务栏插件区', () => {

  // 辅助: 打开快捷面板
  const openPanel = async ({ device, agent, system }) => {
    for (let t = 0; t < 3; t++) {
      await device.pressKey('ESC');
      await new Promise(r => setTimeout(r, 300));
      await device.pressKey('ESC');
      await new Promise(r => setTimeout(r, 800));
      await system.exec('wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; exit 0');
      await new Promise(r => setTimeout(r, 500));
      try {
        await agent.aiTap('任务栏右下角声音图标', { deepThink: true });
        await new Promise(r => setTimeout(r, 2500));
        await agent.aiAssert('快捷面板已打开在屏幕右侧，不是子功能页面', { timeout: 8000 });
        await new Promise(r => setTimeout(r, 1500));
        return true;
      } catch (e) {
        console.log(`    openPanel 第${t+1}次失败: ${String(e).slice(0, 80)}`);
        if (t === 2) throw e;
      }
    }
  };

  // 辅助: 关闭快捷面板
  const closePanel = async ({ device }) => {
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1500));
  };

  // 辅助: Python 平滑拖拽 + 验证
  const dragAndVerify = async ({ device, agent, system }, plugin) => {
    console.log(`  开面板`);
    await openPanel({ device, agent, system });

    const scriptPath = '/home/uos/midscene-uos-latest-x86_64/midscene_dde/test/drag_helper.py';
    console.log(`  Python平滑拖拽: (${plugin.x},${plugin.y}) → (${DROP_X},${DROP_Y})`);
    await system.exec(
      `python3 ${scriptPath} ${plugin.x} ${plugin.y} ${DROP_X} ${DROP_Y} 30 2000`
    );
    await new Promise(r => setTimeout(r, 2500));

    console.log(`  关面板 + 验证`);
    await closePanel({ device });
    await agent.aiAssert(
      `任务栏最右侧声音图标的左边（或紧挨着的位置）可以看到${plugin.desc}图标`,
      { timeout: 10000 }
    );
    console.log(`  ✓ ${plugin.name} PASS`);
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化 + 清理残留');
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await system.exec(CLEANUP_DBUS());
    await new Promise(r => setTimeout(r, 1500));
  });

  test('1504023-拖拽4个插件到任务栏插件区', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await new Promise(r => setTimeout(r, 1000));

    for (let i = 0; i < PLUGINS.length; i++) {
      const p = PLUGINS[i];
      console.log(`\n====== Step ${i+1}: 拖${p.name} ======`);
      await dragAndVerify({ device, agent, system }, p);
    }

    console.log('\n🎉 全部 4 步通过！蓝牙/护眼模式/系统监视器/亮度均成功拖到任务栏插件区');
  }, { timeout: 600000, tags: ['1504023', 'level2', 'laptop'] });

  afterEach(async ({ device, agent, system }) => {
    console.log('\n3. afterEach: D-Bus 兜底清理');
    try { await system.exec(CLEANUP_DBUS()); } catch (e) {}
    await device.releaseAllKeys();
    await device.pressKey('ESC');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理 + 显示桌面');
    try { await system.exec(CLEANUP_DBUS()); } catch (e) {}
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await uos.showDesktop();
  });
});
