/**
 * 用例 PMSID: 1676221
 * 用例标题: 详情页右键菜单操作---保存图片
 * 生成时间: 2026-11-18
 * 用例编写人: UT006487(王薇)
 */

// 测试图片下载后按用例编号命名，避免与其他用例的素材冲突
const CASE_ID = '1676221';
const PIC_NAME = `${CASE_ID}.png`;
const SAVE_NAME = `${CASE_ID}_save`;
// 测试图片从测试机文件服务器下载（与 1676231 用例同一张测试图）
const PIC_URL = 'http://10.7.62.32/midscene-uos/midscene_dde_file_manager/resources/1676231/1%E5%8D%A1982379%E5%90%97.png';

// 通过工具栏插入图片（前置条件：编辑区需要出现图片）
async function insertPicture(agent) {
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

describe('1676221-详情页右键菜单操作---保存图片', () => {
  let picPath = '';

  // 前置1：清理环境（残留进程、应用数据、历史导出文件）并下载测试图片
  beforeAll(async ({ system }) => {
    console.log('1. beforeAll: 清理环境并下载测试图片');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await system.exec('kill -TERM $(pidof dde-file-manager) 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
    await system.exec(`rm -f ~/Desktop/${CASE_ID}* ~/Pictures/image*.png`);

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

  // 前置2：打开语音记事本并全屏
  beforeEach(async ({ uos }) => {
    console.log('2. beforeEach: 打开语音记事本');
    await uos.openApp('语音记事本');
    await new Promise(resolve => setTimeout(resolve, 4000));
    await uos.maximizeWindow();
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  test('1676221-详情页右键菜单操作---保存图片', async ({ agent, device, system }) => {
    // 前置：新建记事本并导入图片
    console.log('前置: 新建记事本并导入图片');
    await agent.aiTap('页面中间的“新建记事本”按钮');
    await agent.aiWaitFor('记事本1');
    await insertPicture(agent);
    await agent.aiAssert('正文编辑区中显示了一张红色渐变的矩形图片');

    // 步骤1: 鼠标右键详情编辑区图片 -- 预期弹出右键菜单
    console.log('步骤1: 右键图片查看右键菜单');
    await agent.aiTap('正文编辑区中的图片');
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiRightClick('正文编辑区中的图片');
    await agent.aiWaitFor('右键菜单');
    await agent.aiAssert('右键菜单中显示查看、删除、全选、复制、剪切、粘贴、保存为这些选项');
    console.log('步骤1 断言通过: 右键菜单包含查看/删除/全选/复制/剪切/粘贴/保存为');

    // 步骤2a: 点击“保存为”，验证默认文件名 image（不改名直接保存到默认目录）
    console.log('步骤2a: 点击保存为，验证默认文件名 image');
    await agent.aiTap('右键菜单中的保存为选项');
    await agent.aiWaitFor('弹出了文件管理器样式的保存对话框');
    await agent.aiAssert('弹出的是文件管理器样式的保存对话框，对话框中有文件名输入框');
    await agent.aiTap('保存对话框中的保存按钮');
    await new Promise(resolve => setTimeout(resolve, 4000));
    let replace = await agent.aiBoolean('是否出现文件已存在是否替换的提示');
    if (replace) {
      await agent.aiTap('替换按钮');
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
    // 真值校验：默认名称为 image，且系统按 png 补全扩展名
    const defaultSaved = await system.exec('ls ~/Pictures/image*.png 2>/dev/null');
    const defaultPath = (((defaultSaved && defaultSaved.stdout) || '') + '').trim();
    if (!defaultPath) {
      throw new Error('保存失败：未按默认文件名 image 在默认目录 ~/Pictures 生成 image*.png');
    }
    const defaultFile = await system.exec(`file ${defaultPath.split('\n')[0]}`);
    const defaultFileType = (((defaultFile && defaultFile.stdout) || '') + '');
    if (!defaultFileType.includes('PNG image')) {
      throw new Error(`默认文件名保存结果不是 PNG 图片：${defaultFileType}`);
    }
    await agent.aiAssert('文件管理器样式的保存对话框已经关闭，界面回到语音记事本的编辑页面');
    console.log(`步骤2a 断言通过: 默认文件名 image 已落盘为 PNG（${defaultPath.split('\n')[0]}）`);

    // 步骤2b: 再次保存为，修改文件名并保存至指定路径（桌面）
    console.log('步骤2b: 另存为到桌面并修改文件名');
    await agent.aiTap('正文编辑区中的图片');
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiRightClick('正文编辑区中的图片');
    await agent.aiWaitFor('右键菜单');
    await agent.aiTap('右键菜单中的保存为选项');
    await agent.aiWaitFor('弹出了文件管理器样式的保存对话框');
    await agent.aiTap('保存对话框左侧的“桌面”');
    await new Promise(resolve => setTimeout(resolve, 2500));
    await agent.aiTap('保存对话框中的文件名输入框');
    await device.pressKey('ctrl+a');
    await device.pressKey('Delete');
    await device.typeText(SAVE_NAME, false);
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert(`保存对话框的文件名输入框中显示 ${SAVE_NAME}`);
    await agent.aiTap('保存对话框中的保存按钮');
    await new Promise(resolve => setTimeout(resolve, 4000));
    replace = await agent.aiBoolean('是否出现文件已存在是否替换的提示');
    if (replace) {
      await agent.aiTap('替换按钮');
      await new Promise(resolve => setTimeout(resolve, 3000));
    }

    // 预期：导出到指定路径成功，文件为可正常打开的 PNG 图片
    const saved = await system.exec(`ls ~/Desktop/${SAVE_NAME}*.png 2>/dev/null`);
    const savedPath = (((saved && saved.stdout) || '') + '').trim();
    if (!savedPath) {
      throw new Error(`保存失败：指定的桌面路径下未找到 ${SAVE_NAME}*.png`);
    }
    const savedFile = await system.exec(`file ${savedPath.split('\n')[0]}`);
    const savedFileType = (((savedFile && savedFile.stdout) || '') + '');
    if (!savedFileType.includes('PNG image')) {
      throw new Error(`指定路径保存结果不是 PNG 图片：${savedFileType}`);
    }
    await agent.aiAssert('文件管理器样式的保存对话框已经关闭，界面回到语音记事本的编辑页面');
    console.log(`步骤2b 断言通过: 图片已保存到指定路径（${savedPath.split('\n')[0]}）`);
  }, { timeout: 1200000, tags: ['1676221', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

  // 后置1：关闭应用并清空应用数据
  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 关闭应用并清理数据');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await system.exec('kill -TERM $(pidof dde-file-manager) 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
    await device.releaseAllKeys();
  });

  // 后置2：删除本用例产生的图片（素材、默认名导出、指定路径导出）并回到桌面
  afterAll(async ({ system, uos }) => {
    console.log('5. afterAll: 删除测试图片');
    await system.exec(`rm -f '${picPath}' ~/Desktop/${CASE_ID}* ~/Pictures/image*.png`);
    const left = await system.exec(`ls ~/Desktop/${CASE_ID}* ~/Pictures/image*.png 2>/dev/null`);
    console.log(`残留检查: ${(((left && left.stdout) || '') + '').trim() || '无'}`);
    await uos.showDesktop();
  });
});
