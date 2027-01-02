export type ChangeKind = "new" | "better" | "fixed";

export interface Release {
  /** Only updates from 1.0.0 on have a number */
  version?: string;
  date: string;
  title: string;
  changes: [ChangeKind, string][];
}

/**
 * What changed, newest first. To release an update, add an entry at the top and
 * put the same number in package.json; the app takes its version from here.
 * This file is public, so nothing personal belongs in it.
 */
export const RELEASES: Release[] = [
  {
    version: "1.16.0",
    date: "2027-01-02",
    title: "Many shifts at once, and what’s coming up",
    changes: [
      ["new", "Hold a day in the shift calendar to select it, tap more, then drop, move or put back all of them, with Undo"],
      ["new", "Christmas and New Year, with their eves, are off by themselves every year. Tap one to work it after all"],
      ["new", "Holidays off in Shifts and pay: choose which days, such as Thanksgiving or July 4th"],
      ["new", "Coming up on Home: your next shifts, late and coming tasks, important dates and payday in one list"],
      ["new", "A short link for My page, with a name you pick"],
      ["new", "A Black & purple theme, and Purple as an accent color"],
      ["better", "The app always opens on Home"],
      ["better", "Pay settings ask if you’re paid every week or every 2 weeks"],
    ],
  },
  {
    version: "1.15.1",
    date: "2027-01-02",
    title: "Shifts and pay, easier to find",
    changes: [
      ["new", "Shifts and pay in Budget shows what you’ve earned so far this week and this pay period"],
      ["better", "Search finds Shifts and pay, and Budget points to it until you’ve set it up"],
      ["fixed", "Date and time boxes no longer overlap the box next to them on iPhone"],
    ],
  },
  {
    version: "1.15.0",
    date: "2027-01-02",
    title: "Tick off your bills",
    changes: [
      ["new", "Tick a subscription or bill once it’s paid, and see how much is still to go this month"],
      ["better", "Search, the small menus, the side menu and the level-up message have an X too"],
      ["better", "The X stays in its corner when you scroll in a long pop-up"],
    ],
  },
  {
    version: "1.14.0",
    date: "2027-01-02",
    title: "Patterns",
    changes: [
      ["new", "See what tends to go together: workouts, habits, spending, focus time, hours at work and mood, week by week"],
      ["new", "A pattern only shows with at least 8 weeks behind it, and says how many"],
      ["new", "“How’s today?” in Today keeps your mood in one tap"],
    ],
  },
  {
    version: "1.13.0",
    date: "2027-01-02",
    title: "Lecture PDFs",
    changes: [
      ["new", "Add a PDF to a class’s notebook and read it in the app, also without internet"],
      ["new", "Select words to highlight them in four colors, and add notes to a highlight or a page"],
      ["new", "Turn a highlight into a flashcard in the set you choose"],
      ["new", "Highlights and notes sync. On another device you pick the same PDF once more, and they’re back in their place"],
    ],
  },
  {
    version: "1.12.0",
    date: "2027-01-02",
    title: "Class notebooks",
    changes: [
      ["new", "A notebook for every class in My Hub, with as many pages as you like"],
      ["new", "Sketch pages: draw with a finger, a mouse or an Apple Pencil, with shapes, an eraser and undo"],
      ["new", "18 circuit symbols that snap to the squares, which you can turn, copy and label"],
      ["new", "Open a class’s notebook from My Hub or Today, and find notes with search"],
    ],
  },
  {
    version: "1.11.0",
    date: "2027-01-02",
    title: "Life RPG",
    changes: [
      ["new", "Life RPG: one level for everything you do, and five skills for the gym, studying, habits, money and trips"],
      ["new", "What you did before counts too. There’s a limit per day, and you never lose a level"],
      ["new", "Three quests a day and three a week, with badges and titles to earn"],
      ["new", "Turn it off any time under Appearance, at the top"],
      ["better", "Finished focus timers and the flashcards you study are now kept per day"],
    ],
  },
  {
    version: "1.10.0",
    date: "2027-01-01",
    title: "All trips",
    changes: [
      ["new", "Plan any trip, not only Japan. Each one has its own plan, map, bookings, packing list, shopping list and budget"],
      ["new", "New trips use the money and the clock of the country you’re going to"],
      ["new", "Deleting a trip hides it. You can put it back from the list of trips"],
      ["better", "Today, search, quick add and the countdown follow the trip that’s on now or comes next"],
    ],
  },
  {
    version: "1.9.0",
    date: "2027-01-01",
    title: "Manga and merch shelf",
    changes: [
      ["new", "Shelf: keep track of the manga you own, which volumes are missing and what you paid, in English and Japanese"],
      ["new", "Scan the barcode on a book to add it. You’re warned when you already have that volume"],
      ["new", "Merch with photos, makers and prices"],
      ["new", "Put something you bought from the trip’s shopping list on your shelf with one tap"],
    ],
  },
  {
    version: "1.8.0",
    date: "2027-01-01",
    title: "Ask Claude",
    changes: [
      ["new", "Ask Claude, on Today and in search: tick what to share, such as tasks, shifts, workouts or your trip, and get it as text to paste into Claude"],
      ["new", "You see and can edit the exact text before you copy it. Nothing is ever sent by itself"],
      ["new", "Booking codes, seats, tickets, links and Wi-Fi passwords are left out, and Budget and Journal start unticked every time"],
    ],
  },
  {
    version: "1.7.0",
    date: "2027-01-01",
    title: "Day planner",
    changes: [
      ["new", "Planner has a Day view: your day hour by hour, with classes and shifts already blocked out, and a whole week on a computer"],
      ["new", "Give a task a time by dragging it, or tap it and pick one. Drag its bottom edge to make it longer"],
      ["new", "Fill my day finds a time for your waiting tasks, nearest due date first, and shows you the plan before anything changes"],
      ["new", "Running late moves the rest of today’s tasks by 15 or 30 minutes, around classes and shifts"],
      ["new", "Tasks you didn’t finish ask for a new time the next day"],
      ["new", "Start studying from a task to open the timer and that class’s flashcards, or start a workout from a gym task"],
      ["better", "Planning a task never changes when it’s due"],
    ],
  },
  {
    version: "1.6.0",
    date: "2027-01-01",
    title: "Flashcards",
    changes: [
      ["new", "A Flashcards section: make sets, put them in folders for your classes, and add pictures"],
      ["new", "Import a whole list from a text file or by pasting it, and export it again"],
      ["new", "Five ways to study: Flashcards, Learn, Test, Match and Review"],
      ["new", "Review brings each card back just before you’d forget it, and Home and Today show how many are waiting"],
      ["new", "Set an exam date, or pick one from Canvas, and your cards are spread over the days left"],
      ["new", "Cards can be read aloud, and search finds them too"],
    ],
  },
  {
    version: "1.5.0",
    date: "2027-01-01",
    title: "Take your trip out, edit it, put it back",
    changes: [
      ["new", "Export on the trip’s Plan tab: days, stops, bookings, budget, to-dos, packing and notes in one text file"],
      ["better", "Importing that file again updates your trip without making copies"],
    ],
  },
  {
    version: "1.4.0",
    date: "2026-12-31",
    title: "Your shifts and paydays",
    changes: [
      ["new", "A Shifts tab in Budget: regular shifts every week, every other week or once a month"],
      ["new", "Tap a day to drop a shift, change its hours, add one or add extra time"],
      ["new", "Time off, lasting schedule changes, and a warning when a week gets longer than you want"],
      ["new", "An estimate for every payday, which learns your take-home pay from what you enter"],
      ["new", "Use the month’s paydays as your income in the budget"],
    ],
  },
  {
    version: "1.3.0",
    date: "2026-12-31",
    title: "Backups that make themselves",
    changes: [
      ["new", "With Dropbox connected, a full backup is saved every week and the last 8 are kept"],
      ["new", "Back up now, and a list of earlier backups to restore from, under Sync and backup"],
      ["new", "Restoring shows the backup’s date and what it holds, and saves your current data first"],
      ["new", "The app tells you when a section suddenly got much smaller, and keeps every older backup"],
      ["new", "Without Dropbox, a reminder once a month to save one yourself"],
    ],
  },
  {
    version: "1.2.0",
    date: "2026-12-31",
    title: "A shopping list for your trip",
    changes: [
      ["new", "Shopping in Japan Trip: what you want to buy, with price, store, notes and a photo"],
      ["new", "See the total in yen and dollars next to what’s left of your shopping budget"],
      ["new", "“Bought it” asks what you paid and logs it as a trip expense, with Undo"],
      ["new", "Search finds things on your shopping list"],
    ],
  },
  {
    version: "1.1.1",
    date: "2026-12-31",
    title: "Easier on your battery",
    changes: [
      ["better", "A running workout, rest or focus timer uses far less battery"],
      ["fixed", "Opening the trip no longer restarts the app when the map can’t load"],
    ],
  },
  {
    version: "1.1.0",
    date: "2026-12-30",
    title: "More room on your phone",
    changes: [
      ["better", "A slim header on phones, so every section starts near the top of the screen"],
      ["better", "Bigger buttons, and no more tiny text"],
      ["better", "Trip stops use the full width on phones; tap one to edit, move or delete it"],
      ["better", "Logging an expense comes first in Budget on phones"],
      ["better", "Dates read like “Today” and “Dec 28”, and labels are in plain words"],
    ],
  },
  {
    version: "1.0.0",
    date: "2026-12-30",
    title: "The first numbered version",
    changes: [
      ["new", "What’s new: a list of what changed in every update, and a version number"],
      ["new", "Trip tickets: keep screenshots of QR codes, or a ticket link, on any booking"],
      ["new", "Edit a subscription’s name, price, due day and category"],
      ["better", "On phones, the X of a pop-up is at the bottom, in reach of your thumb"],
      ["better", "Buttons, pop-ups and section switchers look the same everywhere"],
      ["fixed", "The bottom bar sits lower in the iPhone Home Screen app"],
      ["fixed", "Pop-ups stay above the keyboard on phones"],
    ],
  },
  {
    date: "2026-12-28",
    title: "Trip budget",
    changes: [
      ["new", "Split the trip budget into categories"],
      ["new", "Trip files can include what you already paid"],
    ],
  },
  {
    date: "2026-12-27",
    title: "Trip details and reminders",
    changes: [
      ["new", "Last train countdown"],
      ["new", "Trains, buses and events in bookings"],
      ["new", "Add trip to-dos and school deadlines to your phone’s calendar, with alerts"],
      ["better", "School deadlines follow the time zone you’re in"],
      ["better", "Importing a trip again updates it without making copies"],
    ],
  },
  {
    date: "2026-12-26",
    title: "Where it all started",
    changes: [
      ["new", "Today: tasks, money, training and a weekly recap in one place"],
      ["new", "My Hub: links, classes, Canvas due dates, a wish list and guest Wi-Fi codes"],
      ["new", "A public page to share with a link"],
      ["new", "Cards: Pokémon, Riftbound and Magic, with daily prices"],
      ["new", "Games: Deadlock rank and matches, your library and sale prices"],
      ["new", "Japan travel mode, Japanese address cards and a map that works offline"],
      ["new", "Habits, countdowns, savings goals and your year in review"],
      ["new", "Follow anime and control Spotify from any section"],
      ["new", "Quick add and search from anywhere"],
      ["new", "Light theme and more accent colors"],
      ["better", "Syncs both ways through Dropbox, and works offline"],
    ],
  },
];

export const APP_VERSION = RELEASES[0].version!;
