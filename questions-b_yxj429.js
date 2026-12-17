"use strict";

/* 原创练习第二部分：考点 12—22。以 CC0 1.0 公有领域贡献发布。 */
const QUESTIONS_B = [
  {
    id: "t12q1", topic: "t12", type: "choice", difficulty: "进阶",
    prompt: "若 [[f(n)]] 在 n <= 1 时返回 1，否则返回 n * f(n - 1)，那么 f(4) 的值是多少？",
    options: ["24", "12", "10", "4"],
    answer: 0,
    explanation: "f(4) = 4 × f(3) = 4 × 3 × f(2) = 4 × 3 × 2 × f(1)，而 f(1) = 1，所以结果是 24。"
  },
  {
    id: "t12q2", topic: "t12", type: "code", difficulty: "高频",
    prompt: "编写递归函数 [[long long fact(int n)]]，返回 n 的阶乘，并假设 n 为非负整数。",
    starter: "long long fact(int n) {\n    /* 写出终止条件与递归关系 */\n}",
    solution: String.raw`long long fact(int n) {
    if (n <= 1) {
        return 1;
    }
    return (long long)n * fact(n - 1);
}`,
    rubric: ["基准情况 n <= 1 返回 1", "递归调用规模缩小为 n - 1", "返回值使用 long long 以降低早期溢出风险"],
    explanation: "0! 和 1! 都等于 1，因此 n <= 1 可以作为共同出口；其余情况逐层分解为 n 乘以 (n-1)!。"
  },
  {
    id: "t13q1", topic: "t13", type: "choice", difficulty: "进阶",
    prompt: "关于函数中的 [[static int count = 0;]]，下列说法正确的是哪一项？",
    options: ["只初始化一次，并在多次函数调用之间保留值", "每次调用函数时都重新初始化为 0", "变量会变成全局变量，可在其他函数直接访问", "每次调用后自动恢复为 0"],
    answer: 0,
    explanation: "static 局部变量具有静态存储期，初始化只发生一次；它的名字仍然只在声明块内可见，但值会保留。"
  },
  {
    id: "t13q2", topic: "t13", type: "fill", difficulty: "高频",
    prompt: "具有静态存储期的整型对象若没有显式初始化，其初始值是多少？",
    accept: ["0"], display: "0",
    explanation: "静态存储期对象在程序启动前会被零初始化或常量初始化。全局变量和 static 局部变量都属于静态存储期。"
  },
  {
    id: "t14q1", topic: "t14", type: "choice", difficulty: "高频",
    prompt: "执行 [[int x = 8, *p = &x; *p = 12;]] 后，x 的值是多少？",
    options: ["12", "8", "地址值", "不确定"],
    answer: 0,
    explanation: "p 保存 x 的地址，*p 就是对象 x 本身。执行 *p = 12 会直接修改 x，因此 x 变为 12。"
  },
  {
    id: "t14q2", topic: "t14", type: "fill", difficulty: "基础",
    prompt: "取得一个变量地址所使用的 C 一元运算符是 ______。",
    accept: ["&", "取地址运算符&"], display: "&",
    explanation: "一元 & 是取地址运算符；一元 * 是间接访问运算符，它通过地址访问目标对象。"
  },
  {
    id: "t15q1", topic: "t15", type: "choice", difficulty: "高频",
    prompt: "若 [[int a[4] = {10, 20, 30, 40}; int *p = a + 2;]]，表达式 *p 的值是多少？",
    options: ["30", "20", "40", "10"],
    answer: 0,
    explanation: "a 指向首元素，a + 2 指向下标为 2 的元素 a[2]，其值是 30。"
  },
  {
    id: "t15q2", topic: "t15", type: "code", difficulty: "进阶",
    prompt: "编写函数 [[long long array_sum(const int *a, int n)]]，使用指针遍历数组并返回所有元素之和。",
    starter: "long long array_sum(const int *a, int n) {\n    /* 使用指针遍历，不要通过下标访问 */\n}",
    solution: String.raw`long long array_sum(const int *a, int n) {
    long long sum = 0;
    const int *p = a;
    const int *end = a + n;
    while (p < end) {
        sum += *p;
        p++;
    }
    return sum;
}`,
    rubric: ["sum 使用 long long，降低整数和溢出风险", "p 从 a 出发，每次自增指向下一元素", "循环在 p 到达 a + n 时停止，不越界解引用"],
    explanation: "a + n 指向最后一个元素之后的位置，可以作为循环终点指针但不解引用它。每次累加 *p 后让 p 前进一个元素。"
  },
  {
    id: "t16q1", topic: "t16", type: "choice", difficulty: "易错",
    prompt: "声明 [[int (*p)(int, int);]] 的含义是什么？",
    options: ["p 是指向函数的指针，所指函数接收两个 int 并返回 int", "p 是一个返回 int* 的函数，接收两个 int", "p 是接收两个函数指针的 int 变量", "p 是长度为 2 的 int 指针数组"],
    answer: 0,
    explanation: "(*p) 外面的括号让 p 先与 * 结合为指针，再与外层函数参数列表结合。若写成 int *p(int, int)，才是返回 int* 的函数声明。"
  },
  {
    id: "t16q2", topic: "t16", type: "fill", difficulty: "进阶",
    prompt: "若 [[int (*p)(int, int) = add;]]，通过指针 p 调用 add(3, 4) 的一种写法是 ______。答案使用 p 和参数表达。",
    accept: ["(*p)(3,4)", "p(3,4)"], display: "(*p)(3, 4)",
    explanation: "函数指针解引用后仍是可调用设计符，因此 (*p)(3, 4) 正确；在 C 中函数指针调用也常直接写作 p(3, 4)。"
  },
  {
    id: "t17q1", topic: "t17", type: "choice", difficulty: "高频",
    prompt: "若 [[p]] 是指向 [[struct Student]] 对象的指针，访问其成员 [[name]] 的正确写法是哪一个？",
    options: ["p->name", "p.name", "p::name", "*p.name"],
    answer: 0,
    explanation: "结构体指针使用箭头运算符访问成员，p->name 等价于 (*p).name。点号用于结构体对象本身。"
  },
  {
    id: "t17q2", topic: "t17", type: "code", difficulty: "进阶",
    prompt: "定义学生结构体，包含整型学号、长度为 20 的姓名字符数组和 double 成绩。读入 n 名学生，按输入顺序输出成绩不低于 60 的学生的学号和姓名，每行一组。",
    starter: "#include <stdio.h>\n\n/* 定义结构体并完成程序 */",
    solution: String.raw`#include <stdio.h>

struct Student {
    int id;
    char name[20];
    double score;
};

int main(void) {
    int n;
    scanf("%d", &n);
    for (int i = 0; i < n; i++) {
        struct Student s;
        scanf("%d%19s%lf", &s.id, s.name, &s.score);
        if (s.score >= 60.0) {
            printf("%d %s\n", s.id, s.name);
        }
    }
    return 0;
}`,
    rubric: ["结构体字段类型和数组长度正确", "scanf 读取数组名不加地址符，读取 id 和 score 加 &", "按输入顺序即时筛选并输出成绩不低于 60 的学生"],
    explanation: "不必把所有学生保存在数组里也能按输入顺序筛选：每读入一个完整学生对象，就判断其 score 并输出。"
  },
  {
    id: "t18q1", topic: "t18", type: "choice", difficulty: "基础",
    prompt: "一个不带头结点的单链表，若要可靠表示“后面没有更多结点”，尾结点的 next 通常应设置为什么？",
    options: ["NULL", "尾结点自身的地址", "头结点的地址", "任意非零整数"],
    answer: 0,
    explanation: "尾结点的指针域不指向任何结点，因此设为空指针 NULL。遍历通常以 p != NULL 作为继续条件。"
  },
  {
    id: "t18q2", topic: "t18", type: "fill", difficulty: "基础",
    prompt: "遍历单链表时，常写成 [[for (Node *p = head; p != ______; p = p->next)]]。空格处应填什么？",
    accept: ["NULL", "0"], display: "NULL",
    explanation: "当 p 为 NULL 时已经越过最后一个结点，继续访问 p->value 会解引用空指针，因此循环条件是 p != NULL。"
  },
  {
    id: "t19q1", topic: "t19", type: "choice", difficulty: "高频",
    prompt: "标准库函数 malloc 在分配内存失败时返回什么？",
    options: ["NULL", "0 字节内存块的有效地址", "EOF", "自动终止程序"],
    answer: 0,
    explanation: "malloc 成功时返回所分配内存块的地址，失败时返回空指针 NULL。调用者必须先检查返回值再使用。"
  },
  {
    id: "t19q2", topic: "t19", type: "code", difficulty: "进阶",
    prompt: String.raw`读入整数 n，使用 malloc 为 n 个 int 动态申请空间，再读入 n 个整数并输出它们的和，最后释放内存。假设 n 为正整数。`,
    starter: "int n;\nscanf(\"%d\", &n);\n/* 动态申请、求和、释放 */",
    solution: String.raw`int n;
scanf("%d", &n);
int *a = malloc((size_t)n * sizeof *a);
if (a == NULL) {
    return 1;
}
long long sum = 0;
for (int i = 0; i < n; i++) {
    scanf("%d", &a[i]);
    sum += a[i];
}
printf("%lld\n", sum);
free(a);
a = NULL;`,
    rubric: ["malloc 的字节数为 n * sizeof(int) 并检查 NULL", "只对分配成功的内存进行读写", "求和完成后调用 free，且不再访问已释放内存"],
    explanation: "动态数组 a 可以像普通数组一样使用下标。总和用 long long 更稳妥；程序结束前用 free 归还堆内存。"
  },
  {
    id: "t20q1", topic: "t20", type: "choice", difficulty: "基础",
    prompt: "关于 [[#define]] 宏，下列说法哪一项最准确？",
    options: ["预处理阶段进行文本替换，不创建独立函数调用", "在程序运行时动态计算并缓存结果", "一定比同功能函数运行更安全", "只能在函数内部定义"],
    answer: 0,
    explanation: "#define 是预处理指令，本质是记号替换。它没有函数调用开销，但可能因多次求值、优先级等产生陷阱。"
  },
  {
    id: "t20q2", topic: "t20", type: "fill", difficulty: "高频",
    prompt: "常见的头文件保护结构以 [[#ifndef]] 开始，中间包含 [[#define]]，最后使用哪一条指令结束？",
    accept: ["#endif"], display: "#endif",
    explanation: "条件编译块必须以 #endif 结束。若宏尚未定义，就定义它并纳入文件内容；再次包含时条件为假，内容被跳过。"
  },
  {
    id: "t21q1", topic: "t21", type: "choice", difficulty: "进阶",
    prompt: "二进制数 5（0101）与 3（0011）进行按位与运算 [[5 & 3]]，结果是多少？",
    options: ["1", "7", "6", "0"],
    answer: 0,
    explanation: "0101 与 0011 逐位与：最低位 1&1=1，其余位至少有一个 0，所以结果是 0001，即十进制的 1。"
  },
  {
    id: "t21q2", topic: "t21", type: "fill", difficulty: "基础",
    prompt: "对非负整数 1 左移 3 位，即 [[1 << 3]]，结果的十进制值是多少？",
    accept: ["8"], display: "8",
    explanation: "左移 3 位相当于乘以 2 的 3 次方：1 × 8 = 8。"
  },
  {
    id: "t22q1", topic: "t22", type: "choice", difficulty: "高频",
    prompt: String.raw`使用 [[fopen("data.txt", mode)]] 时，哪个模式会在文件存在时截断原内容，并允许写入文本？`,
    options: ["\"w\"", "\"r\"", "\"a\"", "\"rb\""],
    answer: 0,
    explanation: "文本模式 w 会创建文件或在文件已存在时截断后写入；r 只读；a 在末尾追加；rb 以只读方式按二进制模式打开。"
  },
  {
    id: "t22q2", topic: "t22", type: "code", difficulty: "进阶",
    prompt: "编写程序：以只读方式打开当前目录下的 input.txt，再以写入方式创建 output.txt，把前者中的全部字符逐个复制到后者。任何一个文件打开失败都应给出提示并返回非零值。",
    starter: "FILE *in = fopen(\"input.txt\", \"r\");\n/* 检查 in，打开 out，循环复制，关闭文件 */",
    solution: String.raw`FILE *in = fopen("input.txt", "r");
if (in == NULL) {
    perror("input.txt");
    return 1;
}
FILE *out = fopen("output.txt", "w");
if (out == NULL) {
    fclose(in);
    perror("output.txt");
    return 1;
}
int ch;
while ((ch = fgetc(in)) != EOF) {
    if (fputc(ch, out) == EOF) {
        fclose(in);
        fclose(out);
        return 2;
    }
}
fclose(in);
if (fclose(out) != 0) {
    return 3;
}
return 0;`,
    rubric: ["两次 fopen 后都检查 NULL", "fgetc 的返回值存入 int 以正确识别 EOF", "无论中途是否失败都正确关闭已打开的文件"],
    explanation: "按字节复制不需要给字符强加文本格式，int ch 能安全容纳 unsigned char 的所有值以及 EOF。输出文件打开失败时也要关闭已经打开的输入文件。"
  }
];
