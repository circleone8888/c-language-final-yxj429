"use strict";

/*
 * 22 个 C 语言复习考点。教学文字为原创内容，以 CC0 1.0 公有领域贡献发布。
 */
const TOPICS = [
  {
    id: "t01", title: "程序结构与编译", level: "基础", tone: "violet",
    desc: "从源代码到可执行程序要经过哪些步骤，以及一个 C 程序从哪里开始执行。",
    points: [
      "C 源程序通常经过预处理、编译、汇编和链接，才形成可执行文件。",
      "main 函数是程序开始执行的位置；头文件用于引入函数声明和宏定义。",
      "语句通常以分号结束，花括号用于组织函数体和复合语句。"
    ],
    traps: [
      "把“编译”理解为直接生成可执行文件，忽略了汇编和链接阶段。",
      "认为程序从第一条写在文件里的语句开始执行，而忽略 main 是入口。"
    ],
    example: String.raw`#include <stdio.h>

int main(void) {
    printf("Hello, C!\n");
    return 0;
}`,
    exampleNote: "#include 引入标准输入输出声明；return 0 通常表示程序正常结束。"
  },
  {
    id: "t02", title: "数据类型与变量", level: "基础", tone: "teal",
    desc: "理解整型、浮点型、字符型的基本差别，以及变量声明和类型转换。",
    points: [
      "常见基本类型包括 char、int、float、double；C 标准保证 char 恰好占 1 个字节。",
      "变量在使用前应先赋值；未初始化的自动局部变量，其值不确定。",
      "把浮点数赋给整型变量会向零截断，例如 (int)3.9 的结果是 3。"
    ],
    traps: [
      "默认 double 和 float 占用的字节数在所有平台都完全一样。",
      "把 5 / 2 当作实数除法；两个操作数都是整数时，结果仍为整数。"
    ],
    example: String.raw`int score = 88;
double avg = 86.5;
char grade = 'A';
int cut = (int)9.8;  /* cut 的值为 9 */`,
    exampleNote: "显式强制类型转换写作 (类型名)表达式；浮点数转整数会丢弃小数部分。"
  },
  {
    id: "t03", title: "运算符与表达式", level: "高频", tone: "amber",
    desc: "掌握算术、关系、逻辑、赋值和自增运算的计算顺序与常见陷阱。",
    points: [
      "整数除法会舍去小数部分；取余运算符 % 的两个操作数都必须是整数。",
      "逻辑与 &&、逻辑或 || 具有短路特性：结果已确定时，右侧表达式不会求值。",
      "复合赋值 a += b * 2 等价于 a = a + (b * 2)。"
    ],
    traps: [
      "把 == 写成 =：前者比较，后者赋值，是在 if 条件里非常危险的笔误。",
      "对同一个变量在一条表达式中多次执行顺序不明确的修改。"
    ],
    example: String.raw`int a = 17, b = 5;
printf("%d %d\n", a / b, a % b);  /* 3 2 */
a += b * 2;                       /* a 变为 27 */`,
    exampleNote: "先乘除后加减；赋值运算符通常从右向左结合。"
  },
  {
    id: "t04", title: "输入输出与格式控制", level: "高频", tone: "coral",
    desc: "正确使用 printf、scanf 及其格式说明符，处理宽度、精度与返回值。",
    points: [
      "printf 的 %d 输出 int、%c 输出字符、%f 输出 double、%s 输出字符串。",
      "scanf 读取 double 时必须使用 %lf；读取普通 int 使用 %d。",
      "格式串可以指定宽度和精度，例如 %04d 会用前导零补足至少四位。"
    ],
    traps: [
      "scanf 的第二个及后续参数必须提供地址，例如 &n，而字符串数组名通常可直接使用。",
      "在格式串末尾随意加入空白，可能影响交互输入或字符串解析的预期。"
    ],
    example: String.raw`int n;
double price;
scanf("%d%lf", &n, &price);
printf("数量=%d，金额=%.2f\n", n, price);`,
    exampleNote: "printf 输出 double 用 %f；scanf 输入 double 则要写 %lf。"
  },
  {
    id: "t05", title: "分支结构", level: "基础", tone: "violet",
    desc: "用 if、else if、else 和 switch 表达条件，并正确处理边界。",
    points: [
      "if 的括号中是条件表达式：0 为假，非 0 为真。",
      "多分支判断要注意条件顺序，范围判断通常写成 degree >= 90 && degree <= 100。",
      "switch 的表达式应为整数类型，case 后是整型常量表达式，break 用于跳出。"
    ],
    traps: [
      "在 switch 的 case 末尾漏写 break，使执行意外贯穿到下一个分支。",
      "把数学中的 60 <= score <= 100 直接照搬进 C；它并不表示区间判断。"
    ],
    example: String.raw`if (score >= 90)
    puts("优秀");
else if (score >= 60)
    puts("及格");
else
    puts("继续加油");`,
    exampleNote: "多分支从上到下依次判断，只有第一个成立的分支会执行。"
  },
  {
    id: "t06", title: "循环结构", level: "高频", tone: "teal",
    desc: "在正确时机使用 for、while 和 do-while，并避免死循环与越界。",
    points: [
      "for 常用于次数明确的循环；while 先判断再执行；do-while 至少执行一次循环体。",
      "循环变量通常在进入循环前初始化，并在每轮后按设计更新。",
      "break 结束当前整个循环，continue 跳过本轮剩余语句并进入下一轮判断。"
    ],
    traps: [
      "循环边界写成 i <= n 时，要确认数组下标是否最大只能到 n - 1。",
      "在 while 循环体中忘记更新循环变量，导致条件一直成立。"
    ],
    example: String.raw`int sum = 0;
for (int i = 1; i <= 5; i++) {
    sum += i;
}  /* sum 的值为 15 */`,
    exampleNote: "循环执行 5 次，i 依次取 1、2、3、4、5，最后变为 6 后退出。"
  },
  {
    id: "t07", title: "循环嵌套与图案", level: "进阶", tone: "amber",
    desc: "用外层控制行、内层控制列，分析嵌套循环总次数与输出图案。",
    points: [
      "外层循环每执行一次，内层循环都会从头完整执行。",
      "矩阵和图案题通常让外层变量表示行号，内层变量表示这一行输出的列号。",
      "总执行次数可以按每一轮内层次数相加分析，而不是简单地把层数相加。"
    ],
    traps: [
      "内层循环依赖外层变量时，仍错误地使用固定上界。",
      "在内层循环结束后才输出换行，或把换行错误地放进每一列。"
    ],
    example: String.raw`for (int row = 1; row <= 3; row++) {
    for (int col = 1; col <= row; col++)
        putchar('*');
    putchar('\n');
}  /* 输出三行，星号数依次为 1、2、3 */`,
    exampleNote: "内层上界 row 随外层变化，所以每一行输出的星号数量逐行增加。"
  },
  {
    id: "t08", title: "一维数组与遍历", level: "高频", tone: "coral",
    desc: "理解连续存储、下标范围、初始化和常见遍历算法。",
    points: [
      "长度为 n 的数组下标范围是 0 到 n - 1，a[0] 是第一个元素。",
      "部分初始化的自动数组，其余元素会被初始化为 0。",
      "遍历数组时常见做法包括求和、求最值、计数、查找和原地交换。"
    ],
    traps: [
      "访问 a[n] 并不属于长度为 n 的数组，这是越界访问。",
      "函数形参中的数组名通常会退化为指针，不能再靠 sizeof 求原数组大小。"
    ],
    example: String.raw`int a[] = {4, 7, 2, 9};
int n = sizeof(a) / sizeof(a[0]);  /* n == 4 */
int max = a[0];
for (int i = 1; i < n; i++)
    if (a[i] > max) max = a[i];`,
    exampleNote: "sizeof(a) / sizeof(a[0]) 只在数组类型尚未退化为指针的当前作用域内有效。"
  },
  {
    id: "t09", title: "二维数组与矩阵", level: "进阶", tone: "violet",
    desc: "理解二维数组的行列含义、按行存储和双重循环遍历。",
    points: [
      "int a[2][3] 表示 2 行 3 列，共 6 个 int 元素。",
      "行下标和列下标都从 0 开始，右下角元素是 a[1][2]。",
      "按行遍历时通常外层循环枚举行，内层循环枚举列。"
    ],
    traps: [
      "把 a[2][3] 误解成下标可以取到 2 和 3；声明中的数字表示各维长度。",
      "定义二维数组时省略列数会让编译器无法确定每一行的布局。"
    ],
    example: String.raw`int a[2][3] = {{1, 2, 3}, {4, 5, 6}};
int sum = 0;
for (int i = 0; i < 2; i++)
    for (int j = 0; j < 3; j++)
        sum += a[i][j];  /* sum == 21 */`,
    exampleNote: "声明时可省略第一维长度，但通常必须明确第二维及后续各维长度。"
  },
  {
    id: "t10", title: "字符串与字符数组", level: "高频", tone: "teal",
    desc: "区分字符数组容量与字符串长度，正确使用结束符和字符串函数。",
    points: [
      "C 字符串是以空字符 '\\0' 结尾的字符序列；strlen 不计算结束符。",
      "char s[] = \"hello\" 会分配 6 个字节：5 个字符加 1 个结束符。",
      "strcpy、strcat 等函数不检查目标空间是否足够，目标数组必须留有足够容量。"
    ],
    traps: [
      "混淆 sizeof(s) 与 strlen(s)：前者是数组总字节数，后者是结束符前的字符数。",
      "用 == 比较两个字符数组的内容；数组名比较的是地址，应使用 strcmp。"
    ],
    example: String.raw`#include <string.h>
char word[] = "code";
printf("%zu %zu\n", sizeof(word), strlen(word));  /* 5 4 */
if (strcmp(word, "code") == 0)
    puts("内容相同");`,
    exampleNote: "字符数组需要额外空间存放结束符；字符串函数要包含对应的标准头文件。"
  },
  {
    id: "t11", title: "函数与参数", level: "基础", tone: "amber",
    desc: "拆分问题、声明函数原型、传参和返回值，理解按值传递。",
    points: [
      "函数名、返回类型和参数类型列表共同构成函数接口，调用前应有声明或定义。",
      "C 函数参数通常按值传递：函数得到的是实参值的副本。",
      "return 会结束当前函数并把一个值交还给调用者；void 函数可以只写 return;。"
    ],
    traps: [
      "认为在函数中修改普通形参会改变调用者的实参；需要修改时应传地址。",
      "返回类型写为 int 却返回 double，结果会在返回时转换为 int。"
    ],
    example: String.raw`int square(int n) {
    return n * n;
}

int main(void) {
    int x = 6;
    printf("%d\n", square(x));  /* 36 */
    return 0;
}`,
    exampleNote: "square 接收 x 的副本并返回计算结果，x 自身仍是 6。"
  },
  {
    id: "t12", title: "递归", level: "进阶", tone: "coral",
    desc: "识别递归出口、分解方式和返回路径，避免重复计算和递归过深。",
    points: [
      "递归函数必须至少有一个会直接返回、不再调用自身的终止条件。",
      "每一层调用都应朝终止条件靠近，例如把规模从 n 缩小到 n - 1。",
      "递归调用的返回值可以参与本层计算；栈空间有限，规模大时要警惕过深递归。"
    ],
    traps: [
      "只写递归关系，忘记定义 n <= 1 时的基准情况。",
      "递归函数中直接使用未初始化的局部累加变量，每一层都得到不同副本。"
    ],
    example: String.raw`int factorial(int n) {
    if (n <= 1) return 1;
    return n * factorial(n - 1);
}
/* factorial(4) == 4 * 3 * 2 * 1 == 24 */`,
    exampleNote: "调用先逐层缩小规模，到达出口后再逐层返回并完成乘法。"
  },
  {
    id: "t13", title: "作用域与存储类别", level: "进阶", tone: "violet",
    desc: "区分块作用域、文件作用域，以及自动、静态等存储类别。",
    points: [
      "自动局部变量的生命周期通常随所在的块结束而结束，同名内层变量会遮蔽外层变量。",
      "static 修饰局部变量时，它具有静态存储期：只初始化一次，值在调用之间保留。",
      "具有静态存储期的对象在没有显式初始化时，会按类型初始化为 0。"
    ],
    traps: [
      "把 static 局部变量的作用域理解成整个文件；它仍然只在声明它的块内可见。",
      "返回指向普通局部变量的指针，因为函数结束后该对象的生命周期已经结束。"
    ],
    example: String.raw`int next_id(void) {
    static int id = 0;  /* 只在首次进入时初始化 */
    return ++id;
}
/* 连续调用三次，依次返回 1、2、3 */`,
    exampleNote: "static 改变的是存储期，不会把局部变量的作用域扩大到函数外。"
  },
  {
    id: "t14", title: "指针与地址", level: "高频", tone: "teal",
    desc: "掌握取地址、解引用、空指针和指针类型，建立地址与值之间的联系。",
    points: [
      "& 运算符取得对象地址，* 运算符通过指针访问它指向的对象。",
      "指针变量的类型不仅表示地址，还决定一次解引用访问多少字节以及如何解释数据。",
      "空指针可用 NULL 表示，解引用前必须确保指针指向有效且生命周期内的对象。"
    ],
    traps: [
      "声明 int *p 时星号表示指针类型；表达式中作为一元运算符才表示解引用。",
      "解引用未初始化指针、空指针或已经失效的指针，造成未定义行为。"
    ],
    example: String.raw`int x = 8;
int *p = &x;
*p = 12;  /* 通过 p 修改 x，此时 x == 12 */
printf("%d %d\n", x, *p);`,
    exampleNote: "读作“p 是指向 int 的指针，保存 x 的地址”；*p 就是 x 这个对象。"
  },
  {
    id: "t15", title: "指针与数组", level: "进阶", tone: "amber",
    desc: "理解数组名与首元素地址的关系、指针算术以及下标表达式。",
    points: [
      "在大多数表达式中，数组名会转换为指向首元素的指针。",
      "若 p 指向数组元素，则 p + i 指向其后第 i 个元素；结果不能越出数组边界范围。",
      "a[i] 与 *(a + i) 等价，指针也能使用 p[i] 这种下标写法。"
    ],
    traps: [
      "把数组名当成可重新赋值的指针变量；数组名本身不是变量。",
      "认为 p + 1 一定把地址增加 1 个字节；实际增加一个 p 所指向类型的 sizeof。"
    ],
    example: String.raw`int a[4] = {10, 20, 30, 40};
int *p = a + 1;      /* p 指向 a[1] */
printf("%d\n", *p);  /* 20 */
printf("%d\n", p[1]);/* 30 */`,
    exampleNote: "对 int *p 而言，p + 1 在常见平台上向前跨过 sizeof(int) 个字节。"
  },
  {
    id: "t16", title: "指针与函数", level: "进阶", tone: "coral",
    desc: "通过指针让函数修改调用者数据，并读懂函数指针声明。",
    points: [
      "把变量地址传给函数，函数可通过解引用修改调用者作用域中的对象。",
      "int (*op)(int, int) 表示指向“接收两个 int 并返回 int”的函数。",
      "函数指针可以让调用哪个函数成为运行时的数据，例如回调和分派表。"
    ],
    traps: [
      "函数指针声明漏写括号：int (*fp)(int) 与 int *fp(int) 含义不同。",
      "向函数传递指针后忽略空指针检查，直接解引用。"
    ],
    example: String.raw`void swap(int *a, int *b) {
    int tmp = *a;
    *a = *b;
    *b = tmp;
}
int x = 2, y = 5;
swap(&x, &y);  /* x == 5，y == 2 */`,
    exampleNote: "函数得到的是两个地址，因此交换的是调用者作用域中的 x 和 y。"
  },
  {
    id: "t17", title: "结构体与数据组织", level: "高频", tone: "violet",
    desc: "用 struct 把相关字段组合成一个复合类型，掌握成员访问和初始化。",
    points: [
      "struct 定义一种复合类型，同类型的多个对象可以各自保存一组字段。",
      "普通结构体对象用点运算符 s.score 访问成员，结构体指针用箭头 p->score。",
      "结构体可按值赋值，也可以整体传给函数；若数据较大，常改为传递指针。"
    ],
    traps: [
      "对结构体指针误用点号；p->name 才等价于 (*p).name 所表达的成员访问。",
      "用 == 直接比较两个结构体对象；C 不支持直接对结构体使用该比较。"
    ],
    example: String.raw`struct Student {
    int id;
    char name[20];
    double score;
};
struct Student s = {1001, "小林", 92.5};
struct Student *p = &s;
printf("%s %.1f\n", p->name, p->score);`,
    exampleNote: "p->name 等价于 (*p).name；数组型成员 name 存放的是字符数组。"
  },
  {
    id: "t18", title: "链表基础", level: "进阶", tone: "teal",
    desc: "理解结点、指针域、头指针、遍历、插入和删除的基本过程。",
    points: [
      "单链表结点由数据域和指向下一结点的指针域组成，头指针指向第一个结点。",
      "遍历通常从 head 开始，每次让当前指针前进到下一结点。",
      "修改前驱结点的 next 指针是插入、删除时的关键步骤；删除结点前应保存它的地址。"
    ],
    traps: [
      "遍历时先执行 p = p->next，随后才访问原结点的数据，导致跳过结点。",
      "删除后继结点时没有先保存后继地址，或释放后继续访问该结点。"
    ],
    example: String.raw`struct Node {
    int value;
    struct Node *next;
};
for (struct Node *p = head; p != NULL; p = p->next)
    printf("%d ", p->value);`,
    exampleNote: "创建结点时，末尾结点的 next 应设为 NULL。"
  },
  {
    id: "t19", title: "动态内存管理", level: "进阶", tone: "amber",
    desc: "按需申请堆内存，检查分配结果，并在不再使用时正确释放。",
    points: [
      "malloc 从堆上申请指定字节数的未初始化内存，成功时返回 void *，失败时返回 NULL。",
      "calloc 会申请并清零；realloc 可调整已申请内存块的大小。",
      "每次成功分配的内存最终都应 free；free 后不应再次访问或重复释放。"
    ],
    traps: [
      "调用 malloc 后忘记在使用前检查返回值是否为 NULL。",
      "只释放指向数组首元素的指针，却试图对所有元素指针逐个 free。"
    ],
    example: String.raw`int n = 5;
int *a = malloc((size_t)n * sizeof *a);
if (a == NULL) return 1;
for (int i = 0; i < n; i++) a[i] = i;
free(a);
a = NULL;`,
    exampleNote: "sizeof *a 适合作为 malloc 的元素大小；分配失败必须单独处理。"
  },
  {
    id: "t20", title: "预处理与多文件", level: "基础", tone: "coral",
    desc: "了解 #include、#define、条件编译，以及头文件保护和跨文件声明。",
    points: [
      "以 # 开头的预处理指令在正式编译前处理；#include 引入其他文件的内容。",
      "#define 进行文本宏替换，宏参数应加括号以免运算优先级产生意外。",
      "头文件常用 #ifndef / #define / #endif 防止同一编译单元内重复包含。"
    ],
    traps: [
      "在宏参数两边不加括号，例如 #define DOUBLE(x) x * 2，展开 DOUBLE(1 + 2) 会出错。",
      "在多个源文件中直接定义同名非 static 全局函数，链接时发生多重定义。"
    ],
    example: String.raw`#ifndef GRADE_H
#define GRADE_H

#define DOUBLE(x) ((x) * 2)

int letter_grade(int score);

#endif`,
    exampleNote: "头文件通常放类型、宏和声明；函数实现放在源文件中，最后统一链接。"
  },
  {
    id: "t21", title: "位运算", level: "进阶", tone: "violet",
    desc: "使用按位与、或、异或、取反和移位，在二进制层面处理整数。",
    points: [
      "按位运算逐位操作整数：& 保留共同为 1 的位，| 合并为 1 的位，^ 在两位不同时为 1。",
      "对非负整数，左移 n 位通常等价于乘以 2 的 n 次幂；右移取决于操作数和实现。",
      "清除某一位常用 x & ~(1u << k)，设置某一位常用 x | (1u << k)。"
    ],
    traps: [
      "把逻辑与 &&、逻辑或 || 当成按位与 &、按位或 |。",
      "对有符号负数左移，或把移位位数写为负数、大于等于类型宽度。"
    ],
    example: String.raw`unsigned x = 5;      /* 0101 */
unsigned y = 3;      /* 0011 */
printf("%u %u %u\n", x & y, x | y, x ^ y);
/* 输出：1 7 6 */
if (x & (1u << 2)) puts("第 2 位为 1");`,
    exampleNote: "二进制位的编号通常从最低位 0 开始；位运算题先展开成二进制最稳妥。"
  },
  {
    id: "t22", title: "文件操作", level: "高频", tone: "teal",
    desc: "用 FILE 指针打开、读写和关闭文件，并检查每一步是否成功。",
    points: [
      "fopen 返回 FILE *，失败时返回 NULL；使用前必须检查，使用后应调用 fclose。",
      "文本模式 \"r\" 读取已有文件，\"w\" 创建或截断文件，\"a\" 在末尾追加。",
      "fgetc、fputc 按字符读写，fgets、fputs 按行或字符串读写，fscanf、fprintf 按格式读写。"
    ],
    traps: [
      "用 \"w\" 打开想保留内容的已有文件；它会先清空文件。",
      "读循环只判断 !feof(fp) 而不检查读取函数的返回值，可能多处理一次错误数据。"
    ],
    example: String.raw`FILE *in = fopen("input.txt", "r");
if (in == NULL) {
    perror("input.txt");
    return 1;
}
int ch;
while ((ch = fgetc(in)) != EOF)
    putchar(ch);
fclose(in);`,
    exampleNote: "fgetc 返回 int 才能同时容纳所有字符值和 EOF；路径与权限也会影响打开结果。"
  }
];
