"use strict";

/* 原创练习第一部分：考点 01—11。以 CC0 1.0 公有领域贡献发布。 */
const QUESTIONS_A = [
  {
    id: "t01q1", topic: "t01", type: "choice", difficulty: "基础",
    prompt: "把 C 源程序转换为可执行文件时，下列哪一项是正确的典型处理顺序？",
    options: ["预处理 → 编译 → 汇编 → 链接", "编译 → 预处理 → 链接 → 汇编", "链接 → 编译 → 预处理 → 汇编", "汇编 → 链接 → 预处理 → 编译"],
    answer: 0,
    explanation: "预处理器先处理包含和宏，编译器把预处理后的代码翻译为汇编或目标代码，汇编器生成目标文件，链接器再合并库和多个目标文件。"
  },
  {
    id: "t01q2", topic: "t01", type: "fill", difficulty: "基础",
    prompt: "在通常的托管 C 程序中，执行入口函数的名称是 ______。",
    accept: ["main", "main()"], display: "main",
    explanation: "main 函数是通常托管环境中程序开始执行的入口；其他函数需要被直接或间接调用才会运行。"
  },
  {
    id: "t02q1", topic: "t02", type: "choice", difficulty: "基础",
    prompt: "按照 C 标准，表达式 [[sizeof(char)]] 的值是多少？",
    options: ["1", "2", "4", "由操作系统决定"],
    answer: 0,
    explanation: "C 标准规定 sizeof(char)、sizeof(signed char) 和 sizeof(unsigned char) 都等于 1。这里的“1”表示一个 char 所占的字节数。"
  },
  {
    id: "t02q2", topic: "t02", type: "fill", difficulty: "基础",
    prompt: "若 [[int n = (int)9.8;]]，n 的值是多少？",
    accept: ["9"], display: "9",
    explanation: "浮点数转换为整数时向零截断，小数部分被丢弃。因此 9.8 转换为 int 后是 9。"
  },
  {
    id: "t03q1", topic: "t03", type: "choice", difficulty: "高频",
    prompt: "表达式 [[7 / 2 + 7 % 2]] 的值是多少？",
    options: ["4", "4.5", "4.0", "3"],
    answer: 0,
    explanation: "7 / 2 是整数除法，结果为 3；7 % 2 的结果为 1。二者相加得到 4，整个表达式的类型仍是整数。"
  },
  {
    id: "t03q2", topic: "t03", type: "fill", difficulty: "高频",
    prompt: "执行 [[int a = 3, b = 4; a += b * 2;]] 后，a 的值是多少？",
    accept: ["11"], display: "11",
    explanation: "乘法优先于复合赋值，先算 b * 2 得 8，再执行 a = a + 8，所以 a 变为 11。"
  },
  {
    id: "t04q1", topic: "t04", type: "choice", difficulty: "高频",
    prompt: "若 [[double price;]]，使用 [[scanf]] 从键盘读入 price，应使用哪个格式说明符？",
    options: ["%lf", "%f", "%d", "%c"],
    answer: 0,
    explanation: "scanf 读取 double 使用 %lf；printf 输出 double 时可以使用 %f。两者的规则不要混淆。"
  },
  {
    id: "t04q2", topic: "t04", type: "fill", difficulty: "易错",
    prompt: String.raw`若执行 [[printf("%04d", 12);]]，屏幕上会输出什么？`,
    accept: ["0012"], display: "0012",
    explanation: "宽度 4 表示至少占 4 个字符宽度，0 标志表示用前导零补位。12 只有两位，所以输出 0012。"
  },
  {
    id: "t05q1", topic: "t05", type: "choice", difficulty: "基础",
    prompt: String.raw`执行 [[int a = 3, b = 5; printf("%d", a > b ? a : b);]] 后输出什么？`,
    options: ["5", "3", "1", "0"],
    answer: 0,
    explanation: "a > b 为假，条件运算符选择冒号后的表达式 b，因此输出 5。"
  },
  {
    id: "t05q2", topic: "t05", type: "code", difficulty: "高频",
    prompt: "读入一个 0 到 100 的整数成绩，按以下规则输出等级：90～100 为 A，80～89 为 B，70～79 为 C，60～69 为 D，低于 60 为 E。",
    starter: "int score;\nscanf(\"%d\", &score);\n/* 在这里完成判断与输出 */",
    solution: String.raw`int score;
scanf("%d", &score);
if (score >= 90) {
    puts("A");
} else if (score >= 80) {
    puts("B");
} else if (score >= 70) {
    puts("C");
} else if (score >= 60) {
    puts("D");
} else {
    puts("E");
}`,
    rubric: ["使用 if / else if 让分支互斥", "从高分段到低分段依次判断", "低于 60 的其余情况输出 E"],
    explanation: "从高分向低分依次判断，每个后续分支自然隐含“低于上一阈值”，因此不需要为每个条件都写上下界。"
  },
  {
    id: "t06q1", topic: "t06", type: "choice", difficulty: "高频",
    prompt: "循环 [[for (int i = 1; i <= 5; i += 2)]] 的循环体一共执行几次？",
    options: ["3 次", "2 次", "4 次", "5 次"],
    answer: 0,
    explanation: "i 依次取 1、3、5，每次增加 2；下一次变成 7 时条件不成立，所以一共执行 3 次。"
  },
  {
    id: "t06q2", topic: "t06", type: "fill", difficulty: "基础",
    prompt: "执行 [[int s = 0; for (int i = 1; i <= 5; i++) s += i;]] 后，s 的值是多少？",
    accept: ["15"], display: "15",
    explanation: "循环把 1、2、3、4、5 依次累加，s = 1 + 2 + 3 + 4 + 5 = 15。"
  },
  {
    id: "t07q1", topic: "t07", type: "choice", difficulty: "进阶",
    prompt: "外层循环执行 4 次，每次进入内层后内层循环执行 3 次。若没有提前跳出，内层循环体总共执行多少次？",
    options: ["12 次", "7 次", "4 次", "3 次"],
    answer: 0,
    explanation: "外层每执行一轮，内层都完整执行 3 次，因此总次数是 4 × 3 = 12。"
  },
  {
    id: "t07q2", topic: "t07", type: "code", difficulty: "进阶",
    prompt: "使用嵌套循环输出 1 到 5 的乘法表下半三角：第 i 行输出从 j = 1 到 i 的 i*j，每个结果占 4 个字符宽度，行末换行。",
    starter: "for (int i = 1; i <= 5; i++) {\n    /* 内层循环输出第 i 行 */\n}",
    solution: String.raw`for (int i = 1; i <= 5; i++) {
    for (int j = 1; j <= i; j++) {
        printf("%4d", i * j);
    }
    putchar('\n');
}`,
    rubric: ["外层 i 控制 1 到 5 行", "内层 j 的条件为 j <= i", "每个乘积使用 %4d，行末单独输出换行"],
    explanation: "内层上界依赖当前外层变量 i，因此第 1 行输出 1 个数，第 2 行输出 2 个数，一直到第 5 行输出 5 个数。"
  },
  {
    id: "t08q1", topic: "t08", type: "choice", difficulty: "高频",
    prompt: "执行 [[int a[5] = {1, 2, 3};]] 后，a[4] 的值是多少？",
    options: ["0", "3", "不确定", "语法错误"],
    answer: 0,
    explanation: "初始化列表没有显式给出 a[3] 和 a[4]，自动数组的剩余元素会被初始化为 0。"
  },
  {
    id: "t08q2", topic: "t08", type: "fill", difficulty: "基础",
    prompt: "若 [[int a[] = {1, 2, 3, 4};]]，表达式 [[sizeof(a) / sizeof(a[0])]] 的值是多少？",
    accept: ["4"], display: "4",
    explanation: "a 占用 4 个 int 的总大小，sizeof(a[0]) 是一个 int 的大小，相除得到元素个数 4。"
  },
  {
    id: "t09q1", topic: "t09", type: "choice", difficulty: "基础",
    prompt: "声明 [[int a[2][3];]] 一共包含多少个 int 元素？",
    options: ["6", "5", "9", "2"],
    answer: 0,
    explanation: "第一维长度为 2，第二维长度为 3，所以共有 2 × 3 = 6 个 int 元素。"
  },
  {
    id: "t09q2", topic: "t09", type: "fill", difficulty: "高频",
    prompt: "若 [[int a[2][3] = {{1, 2, 3}, {4, 5, 6}};]]，a[1][2] 的值是多少？",
    accept: ["6"], display: "6",
    explanation: "下标从 0 开始，a[1] 是第二行 {4, 5, 6}，其中的 a[1][2] 是该行第三个元素 6。"
  },
  {
    id: "t10q1", topic: "t10", type: "choice", difficulty: "易错",
    prompt: String.raw`执行 [[char s[] = "hello";]] 后，sizeof(s) 的值是多少？`,
    options: ["6", "5", "4", "由 strlen(s) 决定"],
    answer: 0,
    explanation: "用字符串字面量初始化字符数组会包含结尾空字符 '\\0'，因此共 6 个字节；而 strlen(s) 为 5。"
  },
  {
    id: "t10q2", topic: "t10", type: "fill", difficulty: "基础",
    prompt: "标准库函数 [[strlen(\"hello\")]] 返回多少？",
    accept: ["5"], display: "5",
    explanation: "strlen 统计第一个空字符之前的字符数量，不包含末尾的 '\\0'，所以结果是 5。"
  },
  {
    id: "t11q1", topic: "t11", type: "choice", difficulty: "高频",
    prompt: "若函数定义为 [[int f(double x) { return x; }]]，调用 [[f(3.8)]] 返回的值是多少？",
    options: ["3", "4", "3.8", "编译错误"],
    answer: 0,
    explanation: "函数返回类型为 int，return 表达式的结果会转换为 int，由 3.8 向零截断得到 3。"
  },
  {
    id: "t11q2", topic: "t11", type: "fill", difficulty: "基础",
    prompt: "把实参的值复制一份交给形参，函数内修改普通形参通常不会影响实参，这种方式称为按______传递。",
    accept: ["值", "按值传递", "按值"], display: "值",
    explanation: "C 的参数默认按值传递。若希望函数修改调用者的变量，应传入该变量的地址并通过指针访问。"
  }
];
