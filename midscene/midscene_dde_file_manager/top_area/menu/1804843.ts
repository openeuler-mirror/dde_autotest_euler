/**
 * 用例 PMSID: 1804843
 * 用例标题: 菜单-连接到服务器
 * 生成时间：2026-07-22
 * 用例编写人：UT005045(许琪)
 */

const caseDir = process.env.TESTCASE_DIR;

// 点击主菜单中的"连接到服务器"，未找到则重开主菜单重试
async function tapConnectToServerMenu(agent, device) {
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            await agent.aiTap("连接到服务器", { deepThink: true });
            return;
        } catch (e) {
            console.log(`第${attempt}次点击'连接到服务器'失败，重开主菜单重试`);
            await device.pressKey("Esc");
            await new Promise(resolve => setTimeout(resolve, 800));
            await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
            await agent.aiWaitFor("主菜单已展开");
        }
    }
    throw new Error("多次重试后仍未找到'连接到服务器'菜单项");
}

// 确保协议下拉框当前为指定协议；若已是则直接跳过，
// 否则点击弹窗左侧的协议下拉框（如左侧smb://下拉框）展开协议列表选择并校验，失败重试。
// 注意：不能点地址输入框右侧的下拉箭头，那展开的是历史记录列表，不含协议选项
async function ensureProtocol(agent, device, protocol, currentHint) {
    const already = await agent.aiBoolean(`连接到服务器弹窗中地址输入框显示${protocol}协议前缀`);
    if (already) {
        console.log(`当前协议已是${protocol}，无需在下拉列表中选择`);
        return;
    }
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            // 先点击弹窗内空白处，收起可能残留的历史记录下拉列表
            try { await agent.aiTap("连接到服务器弹窗内任意空白处"); } catch (e0) { }
            await new Promise(resolve => setTimeout(resolve, 600));
            // 点击弹窗左侧显示当前协议的下拉框，展开协议选项列表
            const cbDesc = currentHint ? `连接到服务器弹窗左侧的${currentHint}下拉框` : "连接到服务器弹窗左侧的协议下拉框";
            try {
                await agent.aiTap(cbDesc, { deepThink: true });
            } catch (e1) {
                await agent.aiTap("左侧协议下拉框", { deepThink: true });
            }
            await new Promise(resolve => setTimeout(resolve, 1000));
            // 在展开的协议下拉列表中点击目标协议
            try {
                await agent.aiTap(`协议下拉列表中的${protocol}选项`, { deepThink: true });
            } catch (e2) {
                await agent.aiTap(protocol, { deepThink: true });
            }
            await new Promise(resolve => setTimeout(resolve, 800));
            const ok = await agent.aiBoolean(`连接到服务器弹窗中地址输入框显示${protocol}协议前缀`);
            if (ok) {
                return;
            }
            console.log(`第${attempt}次选择协议${protocol}后前缀未变化，重试`);
        } catch (e) {
            console.log(`第${attempt}次选择协议${protocol}失败，重试`);
            await new Promise(resolve => setTimeout(resolve, 800));
        }
    }
    throw new Error(`多次重试后仍未能选择协议${protocol}`);
}

// 收藏当前输入的URL：先校验是否已收藏，未收藏则点击输入框右侧五角星收藏按钮并校验，
// 仍未生效则用键盘兜底（重新聚焦输入框后tab将焦点移至收藏按钮，回车激活）
async function favoriteCurrentUrl(agent, device, favDesc) {
    for (let i = 1; i <= 2; i++) {
        try {
            await agent.aiWaitFor(favDesc, { timeout: 4000 });
            return;
        } catch (e) { }
        console.log(`第${i}次尝试点击五角星收藏按钮`);
        try {
            await agent.aiTap("连接到服务器弹窗右侧五角星形状收藏按钮", { deepThink: true });
        } catch (e) {
            try { await agent.aiTap("地址输入框右侧的五角星收藏按钮", { deepThink: true }); } catch (e2) { }
        }
        await new Promise(resolve => setTimeout(resolve, 1000));
    }
    console.log("点击方式收藏未生效，改用键盘方式：tab聚焦收藏按钮后回车");
    await agent.aiTap("服务器地址输入框", { deepThink: true });
    await device.pressKey("tab");
    await new Promise(resolve => setTimeout(resolve, 500));
    await device.pressKey("enter");
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiWaitFor(favDesc, { timeout: 8000 });
}

describe('1804843-菜单-连接到服务器', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        await system.exec("kill -TERM $(pidof dde-file-manager)");
        const { cleanFtpMounts } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await cleanFtpMounts(agent, system);
    });


    beforeEach(async ({ device, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');

    });

    test('1804843-菜单-连接到服务器', async ({ device, agent, uos, system }) => {

        const ip = process.env.SMB_IP;
        // 步骤1：打开文件管理器，点击窗口右上角的主菜单按钮，选择连接到服务器
        console.log("步骤1：打开文件管理器，点击主菜单，选择连接到服务器");
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiAssert("文件管理器界面已显示");
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiWaitFor("主菜单已展开");
        await tapConnectToServerMenu(agent, device);
        // 预期1：弹出连接到服务器界面
        await agent.aiAssert("连接到服务器弹窗已弹出");

        // 步骤2：选择协议，在输入框内输入URL地址，点击连接
        console.log("步骤2：选择协议，输入URL地址，点击连接");
        await ensureProtocol(agent, device, "smb://", "smb://");
        await agent.aiTap("smb://旁边地址输入框");
        await device.pressKey("ctrl+a");
        // v2(2026-09-23)：typeText 第二参数 'true' 会自动回车，回车即提交连接、弹窗关闭，
        //   后续 aiTap("连接按钮") 必然 failed to locate（27轮实录）。去掉 auto-enter 保持弹窗打开
        await device.typeText(`${ip}`);
        await new Promise(resolve => setTimeout(resolve, 500));
        // v3(2026-09-23)：v2实录 aiTap("连接按钮") 返回bbox[503,668,608,698]但点击未生效、弹窗仍开。
        //   改为回车优先提交（v1实录回车后弹窗会关闭），失败再deepThink点击连接按钮兜底重试
        await device.pressKey("enter");
        await new Promise(resolve => setTimeout(resolve, 2000));
        try {
            // 预期2：弹框消失，文管主界面显示服务器目录界面
            await agent.aiAssert(`进入到了${ip}服务器目录界面`);
        } catch (e) {
            let connected = false;
            for (let i = 0; i < 2 && !connected; i++) {
                await agent.aiTap("连接按钮", { deepThink: true });
                await new Promise(resolve => setTimeout(resolve, 2000));
                try {
                    await agent.aiAssert(`进入到了${ip}服务器目录界面`);
                    connected = true;
                } catch (e2) { console.log(`第${i + 1}次点击连接按钮后未进入目录界面，重试`); }
            }
            if (!connected) throw new Error("点击连接后未进入服务器目录界面");
        }

        // 步骤3：选择协议，在输入框内输入URL地址，点击右侧加号图标
        console.log("步骤3：选择协议，输入URL地址，点击加号图标收藏");
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await tapConnectToServerMenu(agent, device);
        await new Promise(resolve => setTimeout(resolve, 500));
        await agent.aiAssert("连接到服务器弹窗已弹出");
        await ensureProtocol(agent, device, "smb://", "smb://");
        await agent.aiTap("smb://旁边地址输入框");
        await device.pressKey("Ctrl+A");
        await device.typeText(`${ip}`);
        await device.pressKey("tab");
        // 预期3：输入的URL地址会被加到下方收藏列表中
        await favoriteCurrentUrl(agent, device, `我收藏的服务器中存在smb://${ip}`);

        // 步骤4：多次输入不同URL，点击右侧加号图标
        console.log("步骤4：多次输入不同URL，点击加号图标收藏");
        await ensureProtocol(agent, device, "ftp://", "smb://");
        await agent.aiTap("服务器地址输入框");
        await device.pressKey("Ctrl+A");
        await device.typeText(`20.20.20.20`);
        await device.pressKey("tab");
        await favoriteCurrentUrl(agent, device, `我收藏的服务器中存在ftp://20.20.20.20`);

        await ensureProtocol(agent, device, "sftp://", "ftp://");
        await agent.aiTap("服务器地址输入框");
        await device.pressKey("Ctrl+A");
        await device.typeText(`30.30.30.30`);
        await device.pressKey("tab");
        await favoriteCurrentUrl(agent, device, `我收藏的服务器中存在sftp://30.30.30.30`);
        // 预期4：下方收藏列表出现多个URL地址，超出显示框时出现滚动条
        await agent.aiAssert("我收藏的服务器列表包含多条URL地址");

        // 步骤5：点击连接到服务器输入框旁边的下拉箭头
        console.log("步骤5：点击输入框旁边的下拉箭头");
        await agent.aiTap("地址输入框存在下拉箭头");
        // 预期5：展示搜索记录
        await agent.aiAssert(`下拉列表中展示了smb://${ip}`);

        // 步骤6：点击下拉列表中的清除最近使用的服务器
        console.log("步骤6：点击清除最近使用的服务器");
        await agent.aiTap("清除最近使用的服务器");
        // 预期6：搜索记录被清空
        await agent.aiAssert("地址输入框显示为空");

        // 步骤7：选择下方收藏列表的项目，点击连接
        console.log("步骤7：选择收藏列表项目，点击连接");
        let connected = false;
        for (let i = 0; i < 3 && !connected; i++) {
            if (i > 0) {
                // 弹窗可能已关闭或未打开，重新打开连接到服务器弹窗
                await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
                await tapConnectToServerMenu(agent, device);
                await new Promise(resolve => setTimeout(resolve, 500));
            }
            try {
                await agent.aiTap(`我收藏的服务器下面的smb://${ip}`, { deepThink: true });
            } catch (e) { console.log(`第${i + 1}次点击收藏项失败，重试`); }
            await new Promise(resolve => setTimeout(resolve, 500));
            // v3(2026-09-23)：步骤2实录aiTap("连接按钮")默认模式点击未生效，deepThink提高定位准确性
            await agent.aiTap("连接按钮", { deepThink: true });
            await new Promise(resolve => setTimeout(resolve, 2000));
            try {
                await agent.aiAssert("连接到服务器弹窗已关闭");
                connected = true;
            } catch (e) { console.log(`第${i + 1}次点击连接后弹窗未关闭，重试`); }
        }
        if (!(connected)) throw new Error("点击收藏项后点击连接，弹窗未关闭");
        await agent.aiAssert("文管主界面服务器目录界面");

        // 重新打开连接到服务器弹窗
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await tapConnectToServerMenu(agent, device);
        await agent.aiAssert("连接到服务器弹窗已弹出");

        // 步骤8：选择下方收藏列表的项目，点击右侧减号图标
        console.log("步骤8：选择收藏列表项目，点击减号图标删除");
        let smbDeleted = false;
        for (let i = 0; i < 3 && !smbDeleted; i++) {
            try {
                await agent.aiHover(`我收藏的服务器下面的smb://${ip}`);
                await new Promise(resolve => setTimeout(resolve, 800));
                await agent.aiTap(`smb://${ip}旁边的关闭按钮:X`, { deepThink: true });
                await new Promise(resolve => setTimeout(resolve, 1000));
            } catch (e) { console.log(`第${i + 1}次删除smb://${ip}收藏项失败，重试`); }
            try {
                await agent.aiAssert(`我收藏的服务器列表不存在smb://${ip}`);
                smbDeleted = true;
            } catch (e) { console.log(`第${i + 1}次删除后smb://${ip}仍在收藏列表中，重试`); }
        }
        if (!(smbDeleted)) throw new Error(`删除收藏项smb://${ip}失败`);

        // 步骤9：多次选择下方收藏列表的项目，点击右侧减号图标
        console.log("步骤9：多次选择收藏列表项目，点击减号图标删除");
        const toDelete = ["ftp://20.20.20.20", "sftp://30.30.30.30"];
        for (const fav of toDelete) {
            let deleted = false;
            for (let i = 0; i < 3 && !deleted; i++) {
                try {
                    await agent.aiHover(`我收藏的服务器下面的${fav}`);
                    await new Promise(resolve => setTimeout(resolve, 800));
                    await agent.aiTap(`${fav}旁边的关闭按钮:X`, { deepThink: true });
                    await new Promise(resolve => setTimeout(resolve, 1000));
                } catch (e) { console.log(`第${i + 1}次删除${fav}收藏项失败，重试`); }
                try {
                    await agent.aiAssert(`我收藏的服务器列表不存在${fav}`);
                    deleted = true;
                } catch (e) { console.log(`第${i + 1}次删除后${fav}仍在收藏列表中，重试`); }
            }
            if (!(deleted)) throw new Error(`删除收藏项${fav}失败`);
        }
        // 预期9：正常删除，直到列表被清空
        await agent.aiAssert("我收藏的服务器列表已清空");

        // 关闭连接到服务器弹窗和文件管理器
        await agent.aiTap("连接到服务器弹窗右上角关闭按钮:X");
        await agent.aiTap("文件管理器窗口右上角关闭按钮:X");

    }, { timeout: 1200000, tags: ['1804843', 'level3', 'menu', 'DITT', 'xuqi'] });

    afterEach(async ({ device }) => {
        console.log('4. afterEach: 每个测试后的清理');
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        await system.exec("kill -TERM $(pidof dde-file-manager)");
    });
});
