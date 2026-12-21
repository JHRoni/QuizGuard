/** Demo data: `npm run db:seed`. Safe to run again (skips what already exists). */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function user(loginId: string, name: string, role: 'TEACHER' | 'STUDENT', password: string) {
  const existing = await prisma.user.findUnique({ where: { loginId } });
  if (existing) return existing;
  return prisma.user.create({ data: { loginId, name, role, passwordHash: await bcrypt.hash(password, 10) } });
}

async function main() {
  const teacher = await user('teacher', 'Demo Teacher', 'TEACHER', 'teacher123');
  await user('2203001', 'Ayesha Rahman', 'STUDENT', 'student123');
  await user('2203002', 'Tanvir Hasan', 'STUDENT', 'student123');

  if (await prisma.exam.findUnique({ where: { accessCode: 'DEMO24' } })) {
    console.log('Demo exam already exists.');
    return;
  }
  await prisma.exam.create({
    data: {
      teacherId: teacher.id,
      title: 'CSE 3200 · Mid-term Practice',
      description: 'A mixed practice exam: MCQ, a short written answer and two programming problems.',
      accessCode: 'DEMO24',
      status: 'PUBLISHED',
      mode: 'QUIZ',
      durationMinutes: 45,
      violationAction: 'LOCK',
      maxViolations: 1,
      showLeaderboard: true,
      questions: {
        create: [
          {
            order: 0, type: 'MCQ', prompt: 'What is the time complexity of binary search on a sorted array of n elements?', points: 2,
            options: ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'], correctOptions: [1], languages: [], starterCode: {},
          },
          {
            order: 1, type: 'MCQ', allowMultiple: true, prompt: 'Which of these are stable sorting algorithms? (select all that apply)', points: 3,
            options: ['Merge sort', 'Quick sort', 'Insertion sort', 'Heap sort'], correctOptions: [0, 2], languages: [], starterCode: {},
          },
          {
            order: 2, type: 'WRITTEN', prompt: 'Explain the difference between a process and a thread in 3-5 sentences.', points: 5,
            options: [], correctOptions: [], languages: [], starterCode: {},
          },
          {
            order: 3, type: 'CODE', title: 'Sum of Two Numbers', points: 10, timeLimitMs: 2000,
            prompt: 'Read two integers a and b from standard input (separated by a space) and print their sum.\n\nConstraints: -10^9 <= a, b <= 10^9',
            options: [], correctOptions: [], languages: ['python', 'cpp', 'c', 'javascript'],
            starterCode: {
              python: 'a, b = map(int, input().split())\n# print the answer\n',
              cpp: '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    long long a, b;\n    cin >> a >> b;\n    // print the answer\n    return 0;\n}\n',
            },
            testCases: {
              create: [
                { order: 0, input: '2 3\n', expectedOutput: '5\n', isSample: true },
                { order: 1, input: '-4 10\n', expectedOutput: '6\n', isSample: true },
                { order: 2, input: '1000000000 1000000000\n', expectedOutput: '2000000000\n' },
                { order: 3, input: '0 0\n', expectedOutput: '0\n' },
              ],
            },
          },
          {
            order: 4, type: 'CODE', title: 'Count Vowels', points: 10, timeLimitMs: 2000,
            prompt: 'Read one line of text and print how many vowels (a, e, i, o, u, upper or lower case) it contains.',
            options: [], correctOptions: [], languages: ['python', 'cpp', 'c', 'javascript'], starterCode: {},
            testCases: {
              create: [
                { order: 0, input: 'Hello World\n', expectedOutput: '3\n', isSample: true },
                { order: 1, input: 'AEIOU aeiou\n', expectedOutput: '10\n' },
                { order: 2, input: 'rhythm\n', expectedOutput: '0\n' },
              ],
            },
          },
        ],
      },
    },
  });
  console.log('Seeded: teacher / teacher123, students 2203001 & 2203002 / student123, exam code DEMO24');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
