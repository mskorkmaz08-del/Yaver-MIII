// Inventor missions: the user's path to building software and robots, made from their
// inventor readiness exam (2026-12-11, 15 of 58). Nine missions of hands-on tasks; each ends
// with a demo that works. Only what the exam showed as a gap is here.
// A ticked task is one kv row, `mission:<task id>` = { done, at }, so it syncs like any setting.
import * as db from './db.js';

export const EXAM_URL = 'https://claude.ai/artifact/7yTZdpPDT4vQvRGBWGNrua';
export const PLAN_URL = 'https://claude.ai/artifact/KdSueHZZJtCf7jYVDh4poY';

const t = (id, name, h, text) => ({ id, name, h, text });

export const MISSIONS = [
  { n: 1, id: 'workbench', name: 'Workbench', exam: 'Tools and building with AI', demo: 'A GitHub repo called inventor-lab, with tests passing, that you use for every mission after this one.', tasks: [
    t('m1-git', 'Git', 2, 'Do this mission\'s tasks with one commit per step; break something on purpose, then find it with git diff and fix it with git restore.'),
    t('m1-shell', 'Shell', 2, 'SSH into a Linux VM, find a log line with grep, follow a log with tail -f, and write a 5-line bash script.'),
    t('m1-env', 'Environments', 2, 'Make two uv environments with different PyTorch versions, then run one of them in a Docker container.'),
    t('m1-comp', 'Comprehensions', 1, 'Rewrite 5 loops from your own code as comprehensions; filter a list of detections to confidence > 0.5.'),
    t('m1-debug', 'Debugging', 2, 'Ask an AI for 3 broken functions; read each traceback and fix each one with a test that fails first.'),
  ] },
  { n: 2, id: 'planner', name: 'Path planner', exam: 'Algorithms and data structures', demo: 'A grid map with walls where your planner draws the shortest route, first with BFS and then with A*.', tasks: [
    t('m2-hash', 'Hash sets', 1, 'Time a nested-loop duplicate finder, fix it with a set, time it again; solve Two Sum, Contains Duplicate and Valid Anagram.'),
    t('m2-bsearch', 'Binary search', 2, 'Implement binary search and "first index ≥ x"; find when a sensor log first crosses a threshold.'),
    t('m2-bfs', 'Grid paths', 3, 'BFS on a 2D grid with walls; return the path and draw it with matplotlib.'),
    t('m2-astar', 'A*', 4, 'Turn the planner into A* with heapq and terrain costs; count cells expanded against BFS.'),
  ] },
  { n: 3, id: 'sensors', name: 'Sensors talk', exam: 'Electronics and microcontrollers', demo: 'An IMU on a breadboard streaming live to a plot on your Mac.', tasks: [
    t('m3-ohm', 'Ohm\'s law', 2, 'Wire an LED with a resistor you calculated; measure voltage and current with a multimeter and compare.'),
    t('m3-logic', 'Logic levels', 1, 'Read a button with a pull-up and a potentiometer on a 3.3 V board\'s ADC; bring a 5 V signal in through a divider and measure it.'),
    t('m3-i2c', 'I2C', 3, 'Run an I2C scanner, read an MPU-6050 at 100 Hz, stream it over serial to Python and plot it.'),
    t('m3-noise', 'Noise and averaging', 2, 'With the IMU data, average n readings and plot the spread against σ/√n.'),
  ] },
  { n: 4, id: 'arm', name: 'Arm in code', exam: 'Math for ML and robots', demo: 'An animated 2-link arm on screen that traces a circle you choose.', tasks: [
    t('m4-numpy', 'NumPy shapes', 3, 'Load an image as an array, normalise each channel with broadcasting, stack 8 images into (8, H, W, 3) with no loops.'),
    t('m4-dot', 'Dot product', 2, 'Write cosine similarity in NumPy and rank 5 sentence embeddings against a query.'),
    t('m4-matmul', 'Matrix shapes', 2, 'Write a 2-layer network\'s forward pass in pure NumPy on MNIST batches, asserting every shape.'),
    t('m4-rot', 'Rotations', 3, 'Write rotate(point, angle) and a 3×3 homogeneous transform; animate the arm\'s links.'),
    t('m4-kin', 'Kinematics', 4, 'Forward and inverse kinematics for the 2-link arm; make it trace the circle.'),
  ] },
  { n: 5, id: 'nets', name: 'First neural nets', exam: 'Machine learning core; Deep learning', demo: 'Your own PyTorch training loop reaching 88% on Fashion-MNIST and a CNN reaching 70% on CIFAR-10.', tasks: [
    t('m5-chain', 'Chain rule', 3, 'Differentiate 5 small functions by hand, then check each with finite differences in Python.'),
    t('m5-leak', 'Data leakage', 2, 'Build a scikit-learn Pipeline; show how the score changes if you scale before splitting.'),
    t('m5-lr', 'Learning rate', 2, 'Train one small model at learning rates from 1e-4 to 1 and plot all loss curves together.'),
    t('m5-relu', 'Nonlinearity', 2, 'Fit a 2D spiral in PyTorch with and without ReLU; plot both decision boundaries.'),
    t('m5-head', 'Classification head', 3, 'Full training loop for Fashion-MNIST (Dataset, DataLoader, model, cross-entropy, optimiser, eval) to 88%.'),
    t('m5-cnn', 'Conv output size', 3, 'A small CNN for CIFAR-10, printing every layer\'s output shape, to 70%.'),
  ] },
  { n: 6, id: 'eyes', name: 'Robot eyes', exam: 'Computer vision', demo: 'Your webcam recognising 3 of your own desk objects live, and measuring an object\'s real size.', tasks: [
    t('m6-img', 'Image arrays', 2, 'Webcam with OpenCV, BGR → RGB → tensor, live Canny edges and a colour mask.'),
    t('m6-aug', 'Augmentation', 1, 'Build 4 augmentations, view a grid of samples, drop any that change the label.'),
    t('m6-transfer', 'Transfer learning', 3, 'Photograph 3 desk objects (about 100 each), fine-tune a pretrained ResNet, run it live.'),
    t('m6-iou', 'IoU', 2, 'Write IoU and non-max suppression in NumPy; run them on a pretrained YOLO\'s raw boxes.'),
    t('m6-cam', 'Camera model', 3, 'Calibrate the webcam with a printed checkerboard; measure an object\'s size at a known distance.'),
  ] },
  { n: 7, id: 'make', name: 'Make and move', exam: 'Sketching, CAD, making, planning', demo: 'A motor holding the angle you type, through a bracket you designed and printed on your own printer, controlled by your own PID in C++.', tasks: [
    t('m7-cad', 'Parametric CAD', 4, 'Model a motor bracket in Onshape with fully constrained sketches and variables; change one and watch it update.'),
    t('m7-tol', 'Print tolerances', 2, 'Print a strip of 8.0–8.5 mm holes and pins; save your printer\'s clearance as a CAD variable.'),
    t('m7-torque', 'Torque', 2, 'Compute the torque the joint needs for its load and pick a motor or servo with 2× margin.'),
    t('m7-gear', 'Gear ratio', 2, 'Add a belt or gear reduction; measure speed and the weight it lifts before and after.'),
    t('m7-pid', 'PID', 3, 'Close a PID loop on the motor\'s encoder; tune P, then D, then I, logging each step response.'),
    t('m7-cpp', 'C++', 4, 'Port the PID controller to a C++ class built with CMake.'),
  ] },
  { n: 8, id: 'ros', name: 'ROS 2 robot', exam: 'Robotics: frames, control, ROS 2, learning', demo: 'A simulated TurtleBot that drives a square, sees its own drift, and corrects it.', tasks: [
    t('m8-ros', 'ROS 2', 4, 'A Python node that reads a sensor topic and publishes cmd_vel, plus a service, started with a launch file in Gazebo.'),
    t('m8-tf', 'Frames', 3, 'Publish base → camera transforms, convert a point through tf2, and see it in RViz.'),
    t('m8-bayes', 'Bayes', 3, 'Simulate the medical-test question with 100k people; then a 1D Bayes filter for a robot in a corridor with doors.'),
    t('m8-odom', 'Odometry', 4, 'Drive the square on odometry alone, measure the drift, then add robot_localization and compare.'),
  ] },
  { n: 9, id: 'learning', name: 'Learning robot', exam: 'Robotics; Deep learning', demo: 'An arm that learned a pick from your demonstrations, with its success rate over 20 tries.', tasks: [
    t('m9-gpt', 'Attention', 5, 'Code a tiny character-level GPT (Karpathy\'s "Let\'s build GPT"); ACT, the policy you train next, is a transformer.'),
    t('m9-plan', 'Project planning', 3, 'Write a one-page plan for the pick robot (goal, sensors → compute → actuators, parts list) and get a crude version working in a week.'),
    t('m9-ai', 'Using AI code', 3, 'Have an AI agent build one feature from your written spec; you write the tests first, review the diff, run it in simulation, add speed and joint limits.'),
    t('m9-lerobot', 'Robot learning', 6, 'With LeRobot (simulation or an SO-101 arm), record 30–50 teleoperated demos, train ACT, count successes in 20 tries.'),
  ] },
];

// Missions are personal, so they show only once switched on (Settings → You and goals, or ?missions in the address).
export const enabled = () => !!db.setting('missionsOn', false);
const SETUP = 'Their setup: a MacBook (macOS; Python with uv, VS Code), ROS 2 and Gazebo in an Ubuntu VM in UTM, their own 3D printer, an ESP32 or Arduino kit for the electronics.';

const key = id => `mission:${id}`;
export const isDone = id => !!db.setting(key(id), null)?.done;
export const doneAt = id => db.setting(key(id), null)?.at || null;
export const allTasks = () => MISSIONS.flatMap(m => m.tasks.map(x => ({ ...x, mission: m.n })));
export const findTask = id => allTasks().find(x => x.id === id);
export const mission = n => MISSIONS.find(m => m.n === Number(n) || m.id === n);

export async function setDone(id, done = true) {
  if (!findTask(id)) throw new Error(`No mission task with id ${id}`);
  await db.setSetting(key(id), done ? { done: true, at: new Date().toISOString() } : { done: false, at: null });
}

export function progress(m) {
  const done = m.tasks.filter(x => isDone(x.id));
  const hours = m.tasks.reduce((s, x) => s + x.h, 0);
  return { done: done.length, total: m.tasks.length, hours, hoursDone: done.reduce((s, x) => s + x.h, 0), complete: done.length === m.tasks.length };
}

// The mission to work on now: the first one not finished.
export const current = () => MISSIONS.find(m => !progress(m).complete) || null;

export function totals() {
  const ps = MISSIONS.map(progress);
  return { missionsDone: ps.filter(p => p.complete).length, missions: MISSIONS.length, tasksDone: ps.reduce((s, p) => s + p.done, 0), tasks: ps.reduce((s, p) => s + p.total, 0), hoursDone: ps.reduce((s, p) => s + p.hoursDone, 0), hours: ps.reduce((s, p) => s + p.hours, 0) };
}

// What the assistant reads (get_missions).
export function summary(n) {
  const list = n ? [mission(n)].filter(Boolean) : MISSIONS;
  const cur = current();
  return {
    about: 'Inventor path: nine hands-on missions from the user\'s inventor readiness exam. Each task is something to build or measure; each mission ends with a demo. After a mission, the user retakes that exam section (pass 80%).',
    exam: EXAM_URL, plan: PLAN_URL, totals: totals(), current_mission: cur ? cur.n : null,
    missions: list.map(m => ({ n: m.n, name: m.name, demo: m.demo, exam_section: m.exam, ...progress(m), tasks: m.tasks.map(x => ({ id: x.id, name: x.name, hours: x.h, task: x.text, done: isDone(x.id), done_at: doneAt(x.id) })) })),
  };
}

// One line for the assistant's context: where the user is right now.
export function contextLine() {
  if (!enabled()) return '';
  const cur = current(), tt = totals();
  if (!cur) return `\nInventor missions: all ${tt.missions} done.`;
  const next = cur.tasks.find(x => !isDone(x.id));
  return `\nInventor missions: on mission ${cur.n} (${cur.name}), ${progress(cur).done}/${cur.tasks.length} tasks done; next task: ${next.name}. ${tt.tasksDone}/${tt.tasks} tasks overall (get_missions for details). ${SETUP}`;
}
