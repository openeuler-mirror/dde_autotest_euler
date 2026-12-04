/**
 * 用例 PMSID: 1676233
 * 用例标题: 导入图片 -- 拖拽图片至编辑区
 * 生成时间: 2026-11-12
 * 用例编写人: UT006487(王薇)
 */

// 测试图片下载后按用例编号命名，避免与其他用例的素材冲突
const CASE_ID = '1676233';
const PIC_NAME = `${CASE_ID}.png`;
// 测试图片从测试机文件服务器下载（同一张测试图，不依赖系统已有图片）
// 服务器上的原始文件名：1卡982379吗.png
const PIC_URL = 'http://10.7.62.32/midscene-uos/midscene_dde_file_manager/resources/1676231/1%E5%8D%A1982379%E5%90%97.png';

describe('1676233-导入图片 -- 拖拽图片至编辑区', () => {
  let picPath = '';

  // 前置1：清理环境（残留进程、应用数据、本用例上次遗留的图片）
  beforeAll(async ({ system }) => {
    console.log('1. beforeAll: 清理环境并下载测试图片');
    await system.exec('killall deepin-voice-note');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
    await system.exec(`rm -f ~/Desktop/${CASE_ID}*.png`);

    // 从文件服务器下载测试图片（不依赖系统中已有的图片素材），按用例编号命名后放到桌面
    const who = await system.exec('whoami');
    const user = (((who && who.stdout) || '') + '').trim() || 'uos';
    picPath = `/home/${user}/Desktop/${PIC_NAME}`;
    await system.exec(`curl -s -f -o '${picPath}' '${PIC_URL}'`);
    await new Promise(resolve => setTimeout(resolve, 1000));
    const check = await system.exec(`ls -l '${picPath}'`);
    if (!(((check && check.stdout) || '') + '').includes(PIC_NAME)) {
      throw new Error(`测试图片下载失败: ${PIC_URL}`);
    }
    console.log(`测试图片: ${picPath}`);
  });

  // 前置2：打开记事本，并把窗口移到屏幕右侧，避免遮挡桌面左侧的图片图标
  beforeEach(async ({ system, uos }) => {
    console.log('2. beforeEach: 打开语音记事本并摆放窗口');
    await uos.openApp('语音记事本');
    await new Promise(resolve => setTimeout(resolve, 4000));
    await system.exec("wmctrl -r '语音记事本' -e 0,980,40,900,900");
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  test('1676233-导入图片 -- 拖拽图片至编辑区', async ({ agent }) => {
    // 步骤1: 打开语音记事本（新建记事本，保证有可编辑的正文编辑区）
    console.log('步骤1: 新建记事本');
    await agent.aiTap('页面中间的“新建记事本”按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiAssert('左侧列表中出现记事本1，右侧出现正文编辑区');

    // 步骤2: 拖拽桌面上的图片至编辑区
    console.log('步骤2: 拖拽桌面图片至正文编辑区');
    const iconVisible = await agent.aiBoolean(`桌面上能看到名称为 ${PIC_NAME} 的图片文件图标`);
    if (!iconVisible) {
      // 窗口仍遮挡图标时，再往右挪一次
      await agent.aiAssert('桌面上的图片文件图标可见');
    }
    await agent.aiDrag(`桌面上的 ${PIC_NAME} 图片文件图标`, '右侧的正文编辑区', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 预期: 编辑区显示该图片
    await agent.aiAssert('正文编辑区中显示了一张红色渐变的矩形图片');
  }, { timeout: 1200000, tags: ['1676233', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

  // 后置1：关闭应用并清空应用数据，保证下一个用例/下次执行环境干净
  afterEach(async ({ system }) => {
    console.log('4. afterEach: 关闭应用并清理数据');
    await system.exec('killall deepin-voice-note');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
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
