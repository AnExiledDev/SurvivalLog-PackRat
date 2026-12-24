Name: Pack Rat
Summary: Set how much your backpack, shopping cart, car and storage can hold: grid sizes, weight limits, item sizes and item weights, by category or one by one, in two Mod Manager tabs. Out of the box it changes nothing until you set it up. Choose how much a heavy load slows you down. Changes apply right away, and nothing that stops fitting is lost.

Description (BBCode):
[center][img]https://sldb.core-directive.com/media/save/3-remove-with-care.png[/img]
[img]https://sldb.core-directive.com/media/notice/off.png[/img][/center]

Survival Log limits how much your bags, storage and vehicles can hold, both in weight and in grid space. Pack Rat lets you set both, make items smaller or lighter, and choose how much a heavy load slows you down.

Out of the box Pack Rat changes nothing: every setting starts at the game's value. Set it up in [url=https://www.nexusmods.com/survivallog/mods/73]Mod Manager[/url] (the easy way) or in the config file.

[size=5]Main features[/size]
[list]
[*][b]More carry weight everywhere[/b]: your backpack, the hiking pack, the warehouse bag, the shopping cart, the car and storage with a weight limit all get the new limit. 2 means twice the game's limit. Any value from 0.1 to 1000 works, and a value below 1 makes the game harder. It starts at 1, which is the game's limit.[/*]
[*][b]Bigger bags and storage[/b]: the Inventories tab in Mod Manager makes everything bigger at once, sets the size of a whole category, or sets the columns, rows and weight limit of one bag or storage piece. A preview shows how a full bag looks at the new size.[/*]
[*][b]Categories of about the same size[/b]: Bags, Vehicles, Small storage, Medium storage, Large storage and Extra large storage. Set a category's columns and rows and every inventory in it gets that size. A size set for one inventory beats its category.[/*]
[*][b]Changes apply right away[/b]: in a game, new sizes, weight limits, item sizes and item weights apply as soon as you change them.[/*]
[*][b]Smaller, lighter items[/b]: the Items tab makes every item 1x1 or half its size, or sets a size or weight for a whole category, a food group or a single item.[/*]
[*][b]Lighter or heavier items[/b]: one setting multiplies the weight of every item, from 0.1x to 3x.[/*]
[*][b]Choose how a heavy load slows you down[/b]: keep the game's slowdown, pick where it starts and how strong it is, or turn it off and stop picking things up at the limit instead.[/*]
[*][b]Nothing is lost[/b]: when a bag gets smaller or an item gets bigger, items that no longer fit move to a free spot in the same bag. If the bag is full, they go into the shopping bags in the living room, or onto the floor if those are full too. A message tells you how many moved.[/*]
[*][b]Big bags scroll[/b]: a bag too tall or wide for the screen gets a scrollbar on the bag screen, so the rest of the screen keeps its size. Turn [font=Courier New]ScrollBars[/font] off to shrink the whole screen to fit instead.[/*]
[*][b]Talents still count[/b]: talents that raise your carry weight add on top of the new limit.[/*]
[/list]
Pack Rat writes nothing into your save and does not edit game files. Before you remove it, turn on [font=Courier New]UninstallPrep[/font] and load your save: everything goes back to the game's sizes and weights, and a message says when it is safe to remove.

Works in English, Chinese, Korean, Japanese, Russian and French. Korean, Japanese, Russian and French are machine translations and need Exiled's Toolkit 0.47.0 or later. The game has no French pack, so to get French, pick it in the Toolkit's Language setting.

[size=5]Known issues[/size]
[list]
[*]After you change the slowdown settings during a game, a slowdown that had already started can keep its old strength until it ends.[/*]
[*][font=Courier New]UninstallPrep[/font] waits for you to load a save. Turning it on during a game changes nothing until the next load.[/*]
[*]On a big bag that scrolls, scroll to the spot you want before you drag an item there.[/*]
[*]Very large carry weights are capped, because the game can't store a bigger weight limit. At 1000x the hiking pack, warehouse bag, shopping cart and car stop at about 833x, 801x, 556x and 208x.[/*]
[*]The shopping bags in the living room hold only so much. When they are full, the rest goes on the floor.[/*]
[/list]

[center][img]https://sldb.core-directive.com/img/mods-banner.jpg[/img]
[size=4][url=https://www.nexusmods.com/survivallog/mods/73]Get Mod Manager[/url] to set up all your mods in game  |  [url=https://sldb.core-directive.com/en/]Open the Survival Log wiki[/url] for items, recipes and maps[/size][/center]

[size=5]Requirements[/size]
[list]
[*]Survival Log 1.2.24806. A game update can break it until the mod is updated.[/*]
[*][url=https://www.nexusmods.com/survivallog/mods/12]BepInEx for Survival Log[/url]. Install it first.[/*]
[*][url=https://www.nexusmods.com/survivallog/mods/61]Exiled's Toolkit[/url] 0.36.1 or newer. Pack Rat does not load without it. It shows Pack Rat's messages and connects the Inventories and Items tabs to the mod.[/*]
[*]Optional: [url=https://www.nexusmods.com/survivallog/mods/73]Mod Manager[/url], for the Inventories and Items tabs and the Mods screen. Without it, change the settings in the config file.[/*]
[/list]

[size=5]Installation[/size]
[list=1]
[*]Install [url=https://www.nexusmods.com/survivallog/mods/12]BepInEx[/url] [i](if no other mods were installed before, start the game once so BepInEx finishes setup, then quit)[/i].[/*]
[*]Install [url=https://www.nexusmods.com/survivallog/mods/61]Exiled's Toolkit[/url] the same way: download its zip and extract it into the game folder.[/*]
[*]Download the zip from the Files tab.[/*]
[*]Extract it into the game folder (the folder with [font=Courier New]SurvivalLog.exe[/font]). The zip holds a BepInEx folder, so the DLL lands in the right place. When asked, merge the folders. The result should be:
[code]C:\Program Files (x86)\Steam\steamapps\common\Survival Log\BepInEx\plugins\PackRat.dll[/code][/*]
[/list]

[size=5]Uninstall[/size]
If you changed bag or item sizes, turn on [font=Courier New]UninstallPrep[/font] first, load your save, and go home if you're out. When the message says Pack Rat is safe to remove, save the game and quit. Then delete [font=Courier New]PackRat.dll[/font] from the [font=Courier New]BepInEx\plugins[/font] folder.

[size=5]Configuration[/size]
Bag and item sizes are set on the Inventories and Items tabs in Mod Manager. The other settings ([font=Courier New]CarryWeight[/font], [font=Courier New]ItemWeight[/font], [font=Courier New]Overweight[/font], [font=Courier New]UninstallPrep[/font]) are on the Mods screen, or in [font=Courier New]BepInEx\config\com.dev.survivallog.packrat.cfg[/font] while the game is closed (see [url=https://github.com/AnExiledDev/SurvivalLog-PackRat/blob/main/CONFIG.md]CONFIG.md[/url] for details). In a game, changes apply right away. Otherwise they apply when you load a save.

[size=5]Feedback[/size]
Found a bug or have an idea? Come say hi in the [url=https://discord.gg/pDrQtqbZgb]unofficial modding Discord for Survival Log[/url], or post in this page's Posts tab. For bugs, please include [font=Courier New]BepInEx\LogOutput.log[/font].
To reach me directly, message [b]exiled.dev[/b] on Discord. You can find me in the [url=https://discord.gg/pDrQtqbZgb]unofficial modding Discord[/url] and the [url=https://discord.gg/MZGg4gQAUe]official Survival Log Discord[/url]. I'm also on X as [url=https://x.com/AnExiledDev]@AnExiledDev[/url]. My mods are on the [url=https://steamcommunity.com/id/AnExiledDev/myworkshopfiles?appid=4164790]Steam Workshop[/url] too.

[size=5]Source and license[/size]
Open source under MIT: [url=https://github.com/AnExiledDev/SurvivalLog-PackRat]github.com/AnExiledDev/SurvivalLog-PackRat[/url]

[line]
[size=5]简体中文[/size]

在 Survival Log 里，背包、储物家具和载具能装多少东西，既受负重限制，也受格子数量限制。Pack Rat 让你同时调整这两项，还能让物品更小、更轻，并决定背得太重时减速多少。

默认情况下 Pack Rat 不会改变任何东西：每个设置一开始都是游戏原值。推荐用 [url=https://www.nexusmods.com/survivallog/mods/73]Mod Manager[/url] 来设置，也可以改配置文件。

[size=5]主要功能[/size]
[list]
[*][b]处处负重更高[/b]：普通背包、野外登山包、仓管背包、购物车、轿车以及有负重上限的储物家具都会使用新的上限。2 表示游戏原有上限的两倍。可设为 0.1 到 1000 之间的任意数值，小于 1 则让游戏更有挑战。默认为 1，即游戏原值。[/*]
[*][b]更大的背包和储物空间[/b]：Mod Manager 的「库存」页面可以一次放大所有库存，按类别设置大小，也可以单独设置某个背包或储物家具的列数、行数和负重上限，还能预览装满后的样子。[/*]
[*][b]按大小分类[/b]：分为背包、载具、小型储物、中型储物、大型储物和超大型储物六类，同一类的大小相近。设置某一类的列数和行数后，这一类里的所有库存都会变成这个大小。单独设置过的库存优先于所属类别。[/*]
[*][b]改动立即生效[/b]：在游戏中修改大小、负重上限、物品占格和物品重量，都会马上生效。[/*]
[*][b]更小、更轻的物品[/b]：「物品」页面可以让所有物品都只占 1x1 或占格减半，也可以为整个类别、某类食物、单件物品设置占格和重量。[/*]
[*][b]物品轻重随你定[/b]：一个设置就能把所有物品的重量调为 0.1 到 3 倍。[/*]
[*][b]减速方式随你选[/b]：保持游戏原有的减速，自己设定从哪里开始减速以及减速多少，或者取消减速、改为到达上限后无法再拾取。[/*]
[*][b]东西不会丢[/b]：背包变小或物品变大后，放不下的物品会挪到同一个背包里的空位；背包满了就装进客厅的购物袋，购物袋也满了才放到地上，并有提示告诉你移动了多少件。[/*]
[*][b]大背包可以滚动[/b]：太高或太宽的背包在背包界面会出现滚动条，界面其他部分不会跟着缩小。关闭 [font=Courier New]ScrollBars[/font] 则把整个界面缩小到能放下为止。[/*]
[*][b]天赋照样生效[/b]：提升负重的天赋会在新上限的基础上继续叠加。[/*]
[/list]
Pack Rat 不会往存档里写入任何内容，也不会修改游戏文件。移除之前，先打开 [font=Courier New]UninstallPrep[/font] 并读取存档：所有大小和重量都会恢复为游戏原值，提示可以安全移除后再移除。

支持英文、中文、韩文、日文、俄文和法文。韩文、日文、俄文和法文是机器翻译，需要 Exiled's Toolkit 0.47.0 或更高版本。游戏没有法语翻译包，想用法语请在 Toolkit 的「Language」设置中选择。

[size=5]已知问题[/size]
[list]
[*]在游戏中修改减速设置后，已经开始的减速可能要等这次减速结束后才换成新的强度。[/*]
[*][font=Courier New]UninstallPrep[/font] 要等读取存档时才生效，在游戏中打开它不会马上有变化。[/*]
[*]背包需要滚动时，请先滚动到想放的位置，再拖动物品过去。[/*]
[*]负重倍数过大时会被限制，因为游戏存不下更大的负重上限。设为 1000 倍时，野外登山包、仓管背包、购物车和轿车分别约为 833、801、556 和 208 倍。[/*]
[*]客厅的购物袋容量有限，装满后其余物品会放到地上。[/*]
[/list]

[url=https://www.nexusmods.com/survivallog/mods/73]获取 Mod Manager[/url]，在游戏里设置所有模组。[url=https://sldb.core-directive.com/zh/]打开 Survival Log 维基[/url]，物品、配方、地图一查就有。

[size=5]前置要求[/size]
[list]
[*]Survival Log 1.2.24806。游戏更新后模组可能暂时失效，直到模组更新为止。[/*]
[*][url=https://www.nexusmods.com/survivallog/mods/12]BepInEx for Survival Log[/url]，请先安装。[/*]
[*][url=https://www.nexusmods.com/survivallog/mods/61]Exiled's Toolkit[/url] 0.36.1 或更新版本。没有它本模组不会加载。Pack Rat 用它显示提示，并让「库存」「物品」页面与模组相连。[/*]
[*]可选：[url=https://www.nexusmods.com/survivallog/mods/73]Mod Manager[/url]，用于「库存」「物品」页面和「模组」界面。没装的话，请在配置文件里修改设置。[/*]
[/list]

[size=5]安装[/size]
[list=1]
[*]安装 [url=https://www.nexusmods.com/survivallog/mods/12]BepInEx[/url] [i]（如果之前没有装过其他模组，先启动一次游戏，让 BepInEx 完成初始化，然后退出）[/i]。[/*]
[*]用同样的方式安装 [url=https://www.nexusmods.com/survivallog/mods/61]Exiled's Toolkit[/url]：下载它的压缩包并解压到游戏目录。[/*]
[*]在「文件」页下载压缩包。[/*]
[*]把压缩包解压到游戏目录（[font=Courier New]SurvivalLog.exe[/font] 所在的文件夹）。压缩包里带有 BepInEx 文件夹，DLL 会自动放到正确位置。如果提示合并文件夹，选择合并。解压后应为：
[code]C:\Program Files (x86)\Steam\steamapps\common\Survival Log\BepInEx\plugins\PackRat.dll[/code][/*]
[/list]

[size=5]卸载[/size]
如果改过背包或物品的大小，请先打开 [font=Courier New]UninstallPrep[/font] 并读取存档，如果在外面就先回家。看到可以安全移除的提示后，存档并退出游戏，再从 [font=Courier New]BepInEx\plugins[/font] 文件夹中删除 [font=Courier New]PackRat.dll[/font]。

[size=5]配置[/size]
背包和物品的大小在 Mod Manager 的「库存」和「物品」页面设置。其他设置（[font=Courier New]CarryWeight[/font]、[font=Courier New]ItemWeight[/font]、[font=Courier New]Overweight[/font]、[font=Courier New]UninstallPrep[/font]）在「模组」界面修改，也可以在游戏关闭时编辑 [font=Courier New]BepInEx\config\com.dev.survivallog.packrat.cfg[/font]。配置文件中的设置有中文说明，完整说明见 [url=https://github.com/AnExiledDev/SurvivalLog-PackRat/blob/main/CONFIG.md]CONFIG.md[/url]（英文）。在游戏中改动会立即生效，否则在读取存档时生效。

[size=5]反馈[/size]
发现 bug 或有好点子？欢迎来 [url=https://discord.gg/pDrQtqbZgb]Survival Log 非官方模组 Discord[/url] 打个招呼，或在本页的「Posts」标签里发帖。报告 bug 时，请附上 [font=Courier New]BepInEx\LogOutput.log[/font]。
想直接联系我，可以在 Discord 上给 [b]exiled.dev[/b] 发消息，我在 [url=https://discord.gg/pDrQtqbZgb]Survival Log 非官方模组 Discord[/url] 和 [url=https://discord.gg/MZGg4gQAUe]Survival Log 官方 Discord[/url] 里。也可以在 X 上找我：[url=https://x.com/AnExiledDev]@AnExiledDev[/url]。我的模组也发布在 [url=https://steamcommunity.com/id/AnExiledDev/myworkshopfiles?appid=4164790]Steam 创意工坊[/url]。

[size=5]源代码与许可[/size]
基于 MIT 许可开源：[url=https://github.com/AnExiledDev/SurvivalLog-PackRat]github.com/AnExiledDev/SurvivalLog-PackRat[/url]
