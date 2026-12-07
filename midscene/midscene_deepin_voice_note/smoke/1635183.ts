/**
 * 用例 PMSID: 1635183
 * 用例标题: 搜索只针对文本笔记列表和详情页的文本，记事本列表不在搜索范围内
 * 生成时间: 2026-05-11
 * 用例编写人: UT006252(杨通)
 */

describe('1635183-搜索只针对文本笔记列表和详情页的文本，记事本列表不在搜索范围内', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    const caseDir = process.env.TESTCASE_DIR;
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
  });

  test('1635183-搜索只针对文本笔记列表和详情页的文本，记事本列表不在搜索范围内', async ({ device, agent, uos }) => {
    console.log('启动语音记事本并最大化窗口');
    await uos.openApp("语音记事本");
    await new Promise(resolve => setTimeout(resolve, 3000));
    await uos.maximizeWindow();

    // ===== 步骤1：输入搜索关键字仅匹配记事本 =====
    console.log('步骤1：输入搜索关键字仅匹配记事本');
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiRightClick('最左侧栏中的记事本1');
    await agent.aiWaitFor('重命名');
    await agent.aiTap('重命名');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await device.typeText('专属记事本名称', true);
    await agent.aiAssert('最左侧栏中出现专属记事本名称');
    await agent.aiTap('顶部带有放大镜图标的搜索框');
    await device.typeText('专属记事本名称', true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('搜索结果区域显示无结果');
    await agent.aiAssert('最左侧栏中没有任何记事本背景处于蓝色状态');
    // 清除搜索框内容
    await agent.aiTap('顶部带有放大镜图标的搜索框中最右侧的X');
    await new Promise(resolve => setTimeout(resolve, 500));

    // ===== 步骤2：输入搜索关键字不匹配记事本、文本笔记和详情页文本 =====
    console.log('步骤2：输入搜索关键字不匹配记事本、文本笔记和详情页文本');
    await agent.aiTap('专属记事本名称');
    await agent.aiTap('右侧文本区域');
    await device.typeText('普通文本内容', true);
    await agent.aiTap('顶部带有放大镜图标的搜索框');
    await device.typeText('完全不存在的关键字XYZ123', true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('搜索结果区域显示无结果');
    await agent.aiAssert('最左侧栏中没有任何记事本背景处于蓝色状态');
    // 清除搜索框内容
    await agent.aiTap('顶部带有放大镜图标的搜索框中最右侧的X');
    await new Promise(resolve => setTimeout(resolve, 500));

    // ===== 步骤3：输入搜索关键字仅匹配文本笔记 =====
    console.log('步骤3：输入搜索关键字仅匹配文本笔记');
    await agent.aiTap('顶部栏中有加号的新建笔记按钮');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiWaitFor('文本1');
    await agent.aiRightClick('文本1');
    await agent.aiWaitFor('重命名');
    await agent.aiTap('重命名');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await device.typeText('独特笔记内容关键字', true);
    await agent.aiTap('顶部带有放大镜图标的搜索框');
    await device.typeText('独特笔记内容关键字', true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('搜索结果中包含独特笔记内容关键字');
    await agent.aiAssert('未出现无搜索结果');
    await agent.aiAssert('最左侧栏中没有任何记事本背景处于蓝色状态');
    // 清除搜索框内容
    await agent.aiTap('顶部带有放大镜图标的搜索框中最右侧的X');
    await new Promise(resolve => setTimeout(resolve, 500));

    // ===== 步骤4：输入搜索关键字仅匹配详情页文本 =====
    console.log('步骤4：输入搜索关键字仅匹配详情页文本');
    await agent.aiTap('顶部栏中有加号的新建笔记按钮');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiWaitFor('文本2');
    await agent.aiTap('文本2');
    await agent.aiTap('右侧文本区域');
    await device.typeText('详情页专属文本内容', true);
    await agent.aiTap('顶部带有放大镜图标的搜索框');
    await device.typeText('详情页专属文本内容', true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('搜索结果中包含文本2');
    await agent.aiAssert('详情页中详情页专属文本内容高亮显示');
    await agent.aiAssert('最左侧栏中没有任何记事本背景处于蓝色状态');
    // 清除搜索框内容
    await agent.aiTap('顶部带有放大镜图标的搜索框中最右侧的X');
    await new Promise(resolve => setTimeout(resolve, 500));

    // ===== 步骤5：输入搜索关键字匹配文本笔记和详情页文本 =====
    console.log('步骤5：输入搜索关键字匹配文本笔记和详情页文本');
    await agent.aiTap('独特笔记内容关键字');
    await agent.aiTap('右侧文本区域');
    await device.typeText('通用关键字出现在详情页', true);
    await agent.aiRightClick('文本2');
    await agent.aiWaitFor('重命名');
    await agent.aiTap('重命名');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await device.typeText('通用关键字', true);
    await agent.aiTap('通用关键字');
    await agent.aiTap('顶部带有放大镜图标的搜索框');
    await device.typeText('通用关键字', true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('页面中间一列的搜索结果中包含通用关键字');
    await agent.aiAssert('详情页中通用关键字高亮显示');
    await agent.aiAssert('最左侧栏中没有任何记事本背景处于蓝色状态');
    // 清除搜索框内容
    await agent.aiTap('顶部带有放大镜图标的搜索框中最右侧的X');
    await new Promise(resolve => setTimeout(resolve, 500));
  }, { timeout: 1200000, tags: ['1635183', 'level1', 'smoke', 'DITT', 'yangtong'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    const caseDir = process.env.TESTCASE_DIR;
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.releaseAllKeys();
  });
});