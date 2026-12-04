/**
 * 用例 PMSID: 1676225
 * 用例标题: 详情页右键菜单操作---复制图片
 * 生成时间: 2026-11-12
 * 用例编写人: UT006487(王薇)
 */

// 测试图片下载后按用例编号命名，避免与其他用例的素材冲突
const CASE_ID = '1676225';
const PIC_NAME = `${CASE_ID}.png`;
// 测试图片从测试机文件服务器下载（同一张测试图，不依赖系统已有图片）
// 服务器上的原始文件名：1卡982379吗.png
const PIC_URL = 'http://10.7.62.32/midscene-uos/midscene_dde_file_manager/resources/1676231/1%E5%8D%A1982379%E5%90%97.png';
const TEXT_LINE = '复制图片用例文本';

// 通过工具栏插入图片（前置条件：编辑区已有图片）
async function insertPicture(agent) {
  // 插入后校验结果，失败自动重试，避免对话框偶发不响应导致后续断言误判
  for (let i = 0; i < 2; i++) {
    await agent.aiTap('顶部工具栏最右侧的插入图片按钮', { deepThink: true });
    await agent.aiWaitFor('弹出选择图片文件的对话框');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiTap('图片选择对话框左侧的“桌面”');
    await new Promise(resolve => setTimeout(resolve, 2500));
    await agent.aiTap(`名称为 ${PIC_NAME} 的图片文件`);
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiTap('图片选择对话框右下角的“打开”按钮');
    await new Promise(resolve => setTimeout(resolve, 4000));
    const inserted = await agent.aiBoolean('正文编辑区中显示了一张红色渐变的矩形图片');
    if (inserted) {
      return;
    }
    console.log(`第 ${i + 1} 次插入图片未成功，重试`);
    await agent.aiTap('正文编辑区的空白区域');
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error(`插入图片失败：正文编辑区未出现 ${PIC_NAME}`);
}

describe('1676225-详情页右键菜单操作---复制图片', () => {
  let picPath = '';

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
    picPath = `/home/${user}/Desktop/${PIC_NAME}`;
    await system.exec(`curl -s -f -o '${picPath}' '${PIC_URL}'`);
    await new Promise(resolve => setTimeout(resolve, 1000));
    const check = await system.exec(`ls -l '${picPath}'`);
    if (!(((check && check.stdout) || '') + '').includes(PIC_NAME)) {
      throw new Error(`测试图片下载失败: ${PIC_URL}`);
    }
    console.log(`测试图片: ${picPath}`);
  });

  // 前置2：打开记事本并全屏
  beforeEach(async ({ uos }) => {
    console.log('2. beforeEach: 打开语音记事本');
    await uos.openApp('语音记事本');
    await new Promise(resolve => setTimeout(resolve, 4000));
    await uos.maximizeWindow();
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  test('1676225-详情页右键菜单操作---复制图片', async ({ agent, device }) => {
    // 前置条件: 编辑区中已导入图片（并保留一行文字，便于粘贴图片到文字行内）
    console.log('前置条件: 新建记事本，输入文字并导入图片');
    await agent.aiTap('页面中间的“新建记事本”按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiTap('右侧正文编辑区');
    await device.typeText(TEXT_LINE, true);
    await new Promise(resolve => setTimeout(resolve, 1500));
    await insertPicture(agent);
    await agent.aiAssert('正文编辑区中显示了一张红色渐变的矩形图片');

    // 步骤1: 鼠标右键详情编辑区图片
    console.log('步骤1: 右键图片查看菜单');
    await agent.aiTap('正文编辑区中的图片');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiRightClick('正文编辑区中的图片');
    await agent.aiWaitFor('右键菜单');

    // 预期1: 弹出右键菜单，包含查看、删除、全选、复制、剪切、粘贴、保存为
    await agent.aiAssert('右键菜单中显示查看、删除、全选、复制、剪切、粘贴、保存为这些选项');

    // 步骤2: 点击“复制”，鼠标右键任意编辑区，选择“粘贴”
    console.log('步骤2: 右键菜单复制后在文字行内粘贴');
    await agent.aiTap('右键菜单中的复制选项');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiRightClick(`正文编辑区中的“${TEXT_LINE}”文字`);
    await agent.aiWaitFor('右键菜单中的粘贴选项');
    await agent.aiTap('右键菜单中的粘贴选项');
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 预期2: 粘贴复制图片，编辑区出现两张相同的图片
    await agent.aiAssert('正文编辑区中出现两张相同的图片');

    // 步骤3: 鼠标点击图片，按 Ctrl+C 键，任意编辑区，按 Ctrl+V
    console.log('步骤3: Ctrl+C / Ctrl+V 复制粘贴图片');
    await agent.aiTap('正文编辑区中第一张图片');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await device.pressKey('ctrl+c');
    await new Promise(resolve => setTimeout(resolve, 2000));
    const selected = await agent.aiBoolean('正文编辑区中的图片处于选中状态（图片周围有蓝色选中框）');
    console.log(`图片是否已选中: ${selected}`);
    // 点击图片下方的空白区域，把光标放到正文里再粘贴
    await agent.aiTap('正文编辑区中图片下方的空白区域');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await device.pressKey('ctrl+v');
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 预期3: 粘贴复制图片，编辑区图片数量继续增加
    await agent.aiAssert('正文编辑区中出现三张相同的图片');
  }, { timeout: 1200000, tags: ['1676225', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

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
