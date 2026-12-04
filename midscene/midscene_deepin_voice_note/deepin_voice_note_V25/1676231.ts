/**
 * 用例 PMSID: 1676231
 * 用例标题: 导入图片---粘贴图片至编辑区
 * 生成时间: 2026-11-12
 * 用例编写人: UT006487(王薇)
 */

// 测试图片下载后按用例编号命名，避免与其他用例的素材冲突
const CASE_ID = '1676231';
const PIC_NAME = `${CASE_ID}.png`;
// 测试图片从测试机文件服务器下载（同一张测试图，不依赖系统已有图片）
// 服务器上的原始文件名：1卡982379吗.png
const PIC_URL = 'http://10.7.62.32/midscene-uos/midscene_dde_file_manager/resources/1676231/1%E5%8D%A1982379%E5%90%97.png';

describe('1676231-导入图片---粘贴图片至编辑区', () => {
  let picPath = '';
  let picDir = '';

  // 前置1：清理环境（残留进程、应用数据、本用例上次遗留的图片）
  beforeAll(async ({ system }) => {
    console.log('1. beforeAll: 清理环境并下载测试图片');
    await system.exec('killall deepin-voice-note');
    await system.exec("kill -TERM $(pidof dde-file-manager)");
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
    await system.exec(`rm -f ~/Desktop/${CASE_ID}*.png`);

    // 从文件服务器下载测试图片（不依赖系统中已有的图片素材），按用例编号命名后放到桌面
    const who = await system.exec('whoami');
    const user = (((who && who.stdout) || '') + '').trim() || 'uos';
    picDir = `/home/${user}/Desktop`;
    picPath = `${picDir}/${PIC_NAME}`;
    await system.exec(`curl -s -f -o '${picPath}' '${PIC_URL}'`);
    await new Promise(resolve => setTimeout(resolve, 1000));
    const check = await system.exec(`ls -l '${picPath}'`);
    if (!(((check && check.stdout) || '') + '').includes(PIC_NAME)) {
      throw new Error(`测试图片下载失败: ${PIC_URL}`);
    }
    console.log(`测试图片: ${picPath}`);
  });

  // 前置2：打开记事本并全屏（先开应用，避免打开应用时输入的应用名覆盖剪贴板）
  beforeEach(async ({ uos }) => {
    console.log('2. beforeEach: 打开语音记事本');
    await uos.openApp('语音记事本');
    await new Promise(resolve => setTimeout(resolve, 4000));
    await uos.maximizeWindow();
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  test('1676231-导入图片---粘贴图片至编辑区', async ({ agent, device, uos }) => {
    // 前置准备: 新建记事本，保证有正文编辑区
    console.log('准备: 新建记事本');
    await agent.aiTap('页面中间的“新建记事本”按钮');
    await agent.aiWaitFor('记事本1');

    // 步骤1: 复制图片（在文件管理器中选中桌面上的测试图片并复制）
    console.log('步骤1: 复制图片');
    await uos.openFileManager();
    await new Promise(resolve => setTimeout(resolve, 4000));
    await device.pressKey('ctrl+l');
    await device.pressKey('ctrl+a');
    await device.typeText(picDir, true);
    await device.pressKey('Enter');
    await new Promise(resolve => setTimeout(resolve, 3000));
    await agent.aiTap(`名称为 ${PIC_NAME} 的图片文件`);
    await new Promise(resolve => setTimeout(resolve, 1000));
    await device.pressKey('ctrl+c');
    await new Promise(resolve => setTimeout(resolve, 2000));
    const copied = await agent.aiBoolean(`${PIC_NAME} 图片文件处于选中状态`);
    if (!copied) {
      throw new Error('复制图片失败：桌面图片文件未被选中');
    }
    // 关闭文件管理器，焦点回到语音记事本
    await uos.closeCurrentWindow();
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 步骤2: 编辑区右键鼠标，选择“粘贴”
    console.log('步骤2: 编辑区右键粘贴');
    await agent.aiRightClick('右侧正文编辑区的空白区域');
    await agent.aiWaitFor('右键菜单中的粘贴选项');
    await agent.aiTap('右键菜单中的粘贴选项');
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 预期: 编辑区显示该图片
    await agent.aiAssert('正文编辑区中显示了一张红色渐变的矩形图片');
  }, { timeout: 1200000, tags: ['1676231', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

  // 后置1：关闭应用并清空应用数据，保证下一个用例/下次执行环境干净
  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 关闭应用并清理数据');
    await system.exec('killall deepin-voice-note');
    await system.exec("kill -TERM $(pidof dde-file-manager)");
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
    await device.releaseAllKeys();
  });

  // 后置2：删除本用例生成的图片并回到桌面
  afterAll(async ({ system, uos }) => {
    console.log('5. afterAll: 删除测试图片');
    await system.exec(`rm -f '${picPath}' ~/Desktop/${CASE_ID}*.png`);
    const left = await system.exec(`ls ~/Desktop/${CASE_ID}*.png 2>/dev/null`);
    console.log(`残留检查: ${(((left && left.stdout) || '') + '').trim() || '无'}`);
    await uos.showDesktop();
  });
});
