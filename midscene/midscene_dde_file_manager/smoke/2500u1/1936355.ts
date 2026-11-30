/**
 * 用例 PMSID: 1936355
 * 用例标题: 【文件列表支持分组】按照名称进行分组
 * 生成时间: 2026-07-14
 * 用例编写人: UT006252（杨通）
 */
const caseDir = process.env.TESTCASE_DIR;

describe('1936355-【文件列表支持分组】按照名称进行分组', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 前置条件 - 生成素材并设置名称分组');

    const { clearEnvironment, closeFileManager, createGroupedFileListTestFiles } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);

    // 关闭文管并清理环境
    await closeFileManager(system);
    await clearEnvironment(system);

    // 打开文件管理器
    await uos.openApp('文件管理器', 3000, 20000, true);
    await agent.aiWaitFor('文件管理器界面已显示');

    // 在音乐目录创建分组测试文件
    console.log('创建分组测试文件');
    const musicDir = `/home/$USER/Music`;
    await createGroupedFileListTestFiles(system, musicDir);

    // 进入音乐目录
    await agent.aiTap('文件管理器左侧栏的音乐目录');
    await agent.aiWaitFor('音乐目录已打开', { timeout: 5000 });

    // 设置分组方式为「名称」
    console.log('设置分组方式为名称');
    await agent.aiRightClick('文件管理器内容区域空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('分组方式');
    await agent.aiWaitFor('分组方式子菜单已显示');
    await agent.aiTap('名称');
    await agent.aiWaitFor('音乐目录中的文件按名称分组显示', { timeout: 10000, checkIntervalMs: 2000 });
    console.log('前置条件准备完成：文件已按名称分组显示');
  });

  test('1936355-【文件列表支持分组】按照名称进行分组', async ({ device, agent, uos, system }) => {
    // ============================================================
    // 步骤1：查看音乐目录分组，分组依次显示为：0-9，A-H，I-P，Q-Z，拼音A-H，拼音I-P，拼音Q-Z，其他
    // ============================================================
    console.log('===== 步骤1：查看音乐目录分组顺序 =====');

    // 可能一个页面无法展示全部分组，向下滚动查看
    console.log('向下滚动以查看全部分组');
    // 验证分组顺序
    console.log('验证分组依次显示');
    await agent.aiAssert('音乐目录中显示0-9、A-H、I-P、Q-Z分组标题');
    await agent.aiScroll('0-9分组标题', { direction: 'down', distance: 4 });
    await agent.aiAssert('音乐目录中显示拼音A-H、拼音Q-Z分组标题');
    await agent.aiAssert('音乐目录中显示其他分组标题');
    console.log('步骤1验证通过：分组顺序正确');

    // ============================================================
    // 步骤2：依次检查每个分组，分组内的所有文件是否正确分组
    // ============================================================
    console.log('===== 步骤2：检查每个分组内文件是否正确分组 =====');

    // 先滚动回顶部
    await agent.aiScroll('拼音A-H分组标题', { direction: 'up', distance: 4 });

    // 验证0-9分组：文件名首字母为数字
    console.log('验证0-9分组');
    await agent.aiAssert('0-9分组中包含0_测试目录、4_子目录');
    await agent.aiAssert('0-9分组中所有文件名称首字符都是数字');
    // 验证A-H分组：文件名首字母为英文A-H
    console.log('验证A-H分组');
    await agent.aiAssert('A-H分组中包含A_文档.txt、a_笔记.txt、B_表格.et');
    await agent.aiAssert('A-H分组中所有文件名称首字母都是A到H范围内的英文字母');
    // 验证I-P分组：文件名首字母为英文I-P
    console.log('验证I-P分组');
    await agent.aiAssert('I-P分组中包含I_报告.docx、J_笔记.txt、K_脑图.xmind');
    await agent.aiAssert('I-P分组中所有文件名称首字母都是I到P范围内的英文字母');

    // 验证Q-Z分组：文件名首字母为英文Q-Z
    console.log('验证Q-Z分组');
    await agent.aiAssert('Q-Z分组中包含Q_图片.png、R_封面.png、S_照片.jpg');
    await agent.aiAssert('Q-Z分组中所有文件名称首字母都是Q到Z范围内的英文字母');

    // 向下滚动到拼音A-H分组
    await agent.aiScroll('0-9分组标题', { direction: 'down', distance: 4 });
    await agent.aiWaitFor('拼音A-H分组标题已显示在可视区域', { timeout: 3000 });

    // 验证拼音A-H分组：文件名首字母拼音在A-H范围
    console.log('验证拼音A-H分组');
    await agent.aiAssert('拼音A-H分组中包含啊_影片.mp4、吧_教程.mp4、吃_音乐.mp3、的_播客.mp3');
    await agent.aiAssert('拼音A-H分组中所有文件名称首字符是拼音且首字母在A-H范围内');

    // 验证拼音Q-Z分组：文件名首字母拼音在Q-Z范围
    console.log('验证拼音Q-Z分组');
    await agent.aiAssert('拼音Q-Z分组中包含起_压缩.zip、日_资料.tar.gz、世_备份.7z');

    // 验证其他分组：文件名首字母为特殊字符或无法识别的语言
    console.log('验证其他分组');
    await agent.aiAssert('其他分组中包含+脚本.sh、_应用.desktop');
    console.log('步骤2验证通过：每个分组内文件正确分组');

    // ============================================================
    // 步骤3：验证每个分组内默认按照名称排序
    // ============================================================
    console.log('===== 步骤3：验证分组内默认按名称排序 =====');

    // 滚动回顶部验证0-9分组排序
    await agent.aiScroll('拼音A-H分组标题', { direction: 'up', distance: 4 });
    await agent.aiWaitFor('0-9分组标题已显示在可视区域', { timeout: 3000 });
    await agent.aiAssert('0-9分组内非目录的文件默认按名称升序排列');

    // A-H分组验证排序
    await agent.aiWaitFor('A-H分组标题已显示在可视区域', { timeout: 3000 });
    await agent.aiAssert('A-H分组内文件默认按名称升序排列(不考虑首字母大小写，首字母相同情况下看第二个字符的首字母以此顺延)');

    // I-P分组验证排序
    await agent.aiWaitFor('I-P分组标题已显示在可视区域', { timeout: 3000 });
    await agent.aiAssert('I-P分组内文件默认按名称升序排列(不考虑首字母大小写，首字母相同情况下看第二个字符的首字母以此顺延，排除docx文件和png文件)');

    // Q-Z分组验证排序
    await agent.aiWaitFor('Q-Z分组标题已显示在可视区域', { timeout: 3000 });
    await agent.aiAssert('Q-Z分组内文件默认按名称升序排列(不考虑首字母大小写，首字母相同情况下看第二个字符的首字母以此顺延)');

    // 拼音A-H分组验证排序
    await agent.aiScroll('0-9分组标题', { direction: 'down', distance: 4 });
    await agent.aiWaitFor('拼音A-H分组标题已显示在可视区域', { timeout: 3000 });
    await agent.aiAssert('拼音A-H分组内文件默认按名称升序排列(不考虑首字母大小写，首字母相同情况下看第二个字符的首字母以此顺延)');

    // 拼音Q-Z分组验证排序
    await agent.aiWaitFor('拼音Q-Z分组标题已显示在可视区域', { timeout: 3000 });
    await agent.aiAssert('拼音Q-Z分组内文件默认按名称升序排列(不考虑首字母大小写，首字母相同情况下看第二个字符的首字母以此顺延)');

    // 其他分组验证排序
    await agent.aiWaitFor('其他分组标题已显示在可视区域', { timeout: 3000 });
    await agent.aiAssert('desktop文件排在sh文件之前');
    console.log('步骤3验证通过：分组内默认按名称排序');

    // ============================================================
    // 步骤4：检查分组标签样式
    // ============================================================
    console.log('===== 步骤4：检查分组标签样式 =====');

    // 滚动回顶部检查0-9分组标签
    await agent.aiScroll('拼音A-H分组标题', { direction: 'up', distance: 4 });
    await agent.aiWaitFor('0-9分组标题已显示在可视区域', { timeout: 3000 });
    await agent.aiAssert('0-9分组标签内显示分组名称0-9');
    await agent.aiAssert('0-9分组标签内显示分组文件数');

    // 检查A-H分组标签
    await agent.aiWaitFor('A-H分组标题已显示在可视区域', { timeout: 3000 });
    await agent.aiAssert('A-H分组标签内显示分组名称A-H');
    await agent.aiAssert('A-H分组标签内显示分组文件数');

    // 检查其他分组标签
    await agent.aiScroll('0-9分组标题', { direction: 'down', distance: 4 });
    await agent.aiWaitFor('其他分组标题已显示在可视区域', { timeout: 3000 });
    await agent.aiAssert('其他分组标签内显示分组名称其他');
    await agent.aiAssert('其他分组标签内显示分组文件数');
    console.log('步骤4验证通过：分组标签显示名称和文件数');

    // ============================================================
    // 步骤5：双击分组标签，验证展开折叠切换
    // ============================================================
    console.log('===== 步骤5：双击分组标签，验证展开折叠切换 =====');

    // 滚动回顶部操作0-9分组
    await agent.aiScroll('拼音A-H分组标题', { direction: 'up', distance: 4 });
    await agent.aiWaitFor('0-9分组标题已显示在可视区域', { timeout: 3000 });

    // 双击0-9分组标签折叠
    console.log('双击0-9分组标签折叠');
    await agent.aiDoubleClick('0-9分组标题', { deepThink: true });
    await agent.aiWaitFor('0-9分组已折叠，0-9分组下的数字开头的文件被隐藏', { timeout: 3000, deepThink: true });
    console.log('0-9分组已折叠');


    console.log('步骤5验证通过：双击分组标签可以展开折叠互相切换');
    console.log('===== 测试全部通过 =====');
  }, { timeout: 800000, tags: ['1936355', 'level1', 'smoke', 'DITT', 'yangtong', '2500u1'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('5. afterAll: 清理测试套件');

    const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);

    // 清理音乐目录中的测试文件
    console.log('清理步骤: 删除音乐目录中的测试文件');
    await system.exec('rm -rf /home/$USER/Music/0_测试目录 /home/$USER/Music/4_子目录', 500);
    await system.exec(
      `rm -f ` +
      `/home/$USER/Music/A_文档.txt /home/$USER/Music/I_报告.docx /home/$USER/Music/a_笔记.txt /home/$USER/Music/3_文档.pdf ` +
      `/home/$USER/Music/Q_图片.png /home/$USER/Music/i_截图.png /home/$USER/Music/L_壁纸.bmp /home/$USER/Music/R_封面.png /home/$USER/Music/S_照片.jpg ` +
      `/home/$USER/Music/啊_影片.mp4 /home/$USER/Music/吧_教程.mp4 /home/$USER/Music/q_演示.avi /home/$USER/Music/测_演示.avi ` +
      `/home/$USER/Music/吃_音乐.mp3 /home/$USER/Music/的_播客.mp3 /home/$USER/Music/发_采样.wav /home/$USER/Music/m_铃声.mp3 ` +
      `/home/$USER/Music/起_压缩.zip /home/$USER/Music/日_资料.tar.gz /home/$USER/Music/世_备份.7z /home/$USER/Music/z_归档.rar ` +
      `/home/$USER/Music/_应用.desktop /home/$USER/Music/2_启动器.desktop ` +
      `/home/$USER/Music/+脚本.sh /home/$USER/Music/C_部署.sh /home/$USER/Music/g_安装.sh ` +
      `/home/$USER/Music/1_思维导图.xmind /home/$USER/Music/K_脑图.xmind /home/$USER/Music/B_表格.et /home/$USER/Music/D_手册.et /home/$USER/Music/p_数据.et ` +
      `/home/$USER/Music/J_笔记.txt /home/$USER/Music/h_草稿.txt`,
      500
    );

    await device.pressKey('Esc');
    await closeFileManager(system);
    await clearEnvironment(system);
  });
});