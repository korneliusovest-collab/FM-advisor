==========================================================================================================
  FM ADVISOR - USER GUIDE
  Transfer, training, tactic, opponent and staff advice read straight from your Football Manager 27 save
==========================================================================================================

CONTENTS
   1. What FM Advisor does
   2. What you need
   3. Installing, updating and uninstalling
   4. The first start
   5. Everyday use
   6. The report, page by page
   7. How to read the numbers and stars
   8. Telling the advisor about your tactics   (tactic.txt)
   9. Scouting your next opponents             (fixtures.txt)
  10. Club colours
  11. Switching to another save
  12. Sporting director mode
  13. Options
  14. Where your files are
  15. Problems and questions


----------------------------------------------------------------------------------------------------------
 1. WHAT FM ADVISOR DOES
----------------------------------------------------------------------------------------------------------
FM Advisor reads your Football Manager save file and turns it into a report in your web browser:

  - your best XI for your own tactic, drawn on a pitch as in the game (with and without the ball), and
    how well every player fits his role - asymmetric formations included
  - tactic suggestions for your style of play, shown as changes on the pitch, and a warning when your
    shape leaves you open to counter-attacks (players switching positions in transition)
  - weak links: the starters, staff roles and training areas that hold the club back most
  - realistic transfer targets for your weakest positions: players who would talk to a club of your
    reputation, marked as a loan or a permanent transfer, and kept within your transfer and wage budget
  - targets that suit your tactic, or your current tactic if you'd rather keep it
  - young players for the future, and undervalued bargains
  - a scouting report and game plan for your next opponents
  - team training priorities and an individual training focus for every player
  - what to do with your reserve and youth players (loan out, give minutes, keep developing)
  - squad depth: a depth chart on the pitch with the two backups for every position
  - youth academy: which U19 / U21 players can become first-team starters, and how to get them there
  - squad planning: who to keep and develop, contracts to renew, successors for older starters, who to
    sell, prospects to buy - and, past the middle of the season, planning for promotion or relegation
    by comparing your squad with the league you are closest to joining
  - what the FM27 match engine rewards and punishes, and how your tactic measures up
  - the backroom staff roles to strengthen, and coaches you could sign

It keeps running while you play: every time the game saves (manual save or autosave) the report is
rebuilt by itself.

It only READS your saves. It never changes them, and it does not touch the game while it runs.

It respects the game's scouting: exact numbers are only shown for players your club knows (your own
squad and players you have scouted). Everyone else is shown with stars and words, as in the game.


----------------------------------------------------------------------------------------------------------
 2. WHAT YOU NEED
----------------------------------------------------------------------------------------------------------
  - Windows 10 or Windows 11. Nothing else to install.
  - Or a Mac (macOS 13 Ventura or newer) with PowerShell 7, a free program from Microsoft. The Mac
    installer offers to install it for you (with Homebrew), or shows where to download it.
  - Football Manager 27 saves. Older games (FM26, FM24...) use a different save format and can't be read.
  - A web browser (Edge, Chrome, Firefox...) to view the report.


----------------------------------------------------------------------------------------------------------
 3. INSTALLING, UPDATING AND UNINSTALLING
----------------------------------------------------------------------------------------------------------
INSTALL ON WINDOWS
  The installer is one file: "FM Advisor Setup.cmd" (the whole program is packed inside it).
  1. Double-click "FM Advisor Setup.cmd".
     If Windows shows "Windows protected your PC", click "More info" > "Run anyway" (the installer is a
     plain script, not a signed program).
  2. It looks for your Football Manager folder (Documents\Sports Interactive\Football Manager 27) and
     lists what it finds. Press Enter for the first one, type another number, B to browse for the
     folder, or paste the folder path. FM Advisor is installed inside it, in "FM Advisor", and your
     save folder (games) is set up for you.
  3. Answer Y to start it straight away.

  Sending it to another computer: email services (Gmail, Outlook) block .cmd files, also inside a zip.
  Share it with a link instead (Google Drive, OneDrive, Dropbox) or copy it with a USB stick.

  You get "FM Advisor" and "FM Advisor - Sporting Director" icons on the desktop and an "FM Advisor" folder in the Start menu with:
     FM Advisor                         start the advisor
     FM Advisor - Sporting Director     start it in sporting director mode (chapter 12)
     FM Advisor - choose another save   pick another save or save folder
     FM Advisor - user guide            this file
     FM Advisor - open folder           where your settings, tactics and fixtures are kept
     Uninstall FM Advisor

INSTALL ON A MAC
  The Mac installer is "FM Advisor Setup (Mac).zip". Double-click the zip to unpack it: you get
  "FM Advisor Setup.command".
  1. Double-click "FM Advisor Setup.command". A Terminal window opens.
     If macOS says it can't be opened (it is a plain script, not an app from the App Store): right-click
     it > Open > Open. On newer macOS: System Settings > Privacy & Security > "Open Anyway".
     Or open Terminal, type  bash  and a space, drag the file into the window and press Enter.
  2. If PowerShell 7 isn't installed yet, it offers to install it with Homebrew. Without Homebrew,
     download the macOS .pkg (arm64 for Apple silicon M1-M4, x64 for Intel Macs) from
     https://aka.ms/powershell-release?tag=stable, install it, and double-click the installer again.
  3. It looks for your Football Manager folder
     (~/Library/Application Support/Sports Interactive/Football Manager 27) and lists what it finds.
     Press Enter for the first one, type another number, B to browse, or drag the folder into the
     Terminal window. FM Advisor is installed inside it, in "FM Advisor".
     (Library is hidden in Finder: in a Finder window or the folder picker press Cmd+Shift+. to see it,
     or use Go > Go to Folder and type ~/Library.)
  4. Answer Y to start it straight away.

  On the Desktop you get "FM Advisor.command" (start the advisor), "FM Advisor - Sporting
  Director.command" (chapter 12) and "FM Advisor - choose another save.command". The report
  opens in your default browser (Safari, Chrome...). Everything else works
  as on Windows; where this guide says ".bat", use the ".command" file of the same name.
  To uninstall: double-click "Uninstall FM Advisor.command" in the FM Advisor folder, then delete the
  three Desktop launchers.

UPDATE
  Run a newer installer ("FM Advisor Setup.cmd" on Windows, "FM Advisor Setup (Mac).zip" on a Mac)
  and pick the same Football Manager folder. Your settings,
  tactics, fixtures and club colours are kept. The first start after an update reads the save again
  (a few minutes).

UNINSTALL (Windows - for a Mac see above)
  Start menu > FM Advisor > Uninstall FM Advisor. It removes the shortcuts and the program, and asks
  whether to delete your own data (settings, tactics, fixtures) too. Your game saves are never touched.

WITHOUT INSTALLING
  You can also just copy the FM Advisor folder anywhere and double-click "Start FM Advisor.bat"
  (on a Mac: "Start FM Advisor.command").


----------------------------------------------------------------------------------------------------------
 4. THE FIRST START
----------------------------------------------------------------------------------------------------------
A black window opens and asks two questions:

  1. WHERE ARE YOUR SAVES?
     It lists the folders where it found Football Manager saves - normally
     Documents\Sports Interactive\Football Manager 27\games (also inside OneDrive). Type the number and
     press Enter. Older games are marked "probably not readable".
     Not listed? Press B to browse for the folder, or paste the folder path.

  2. WHICH SAVE?
     It lists your saves, newest first, with the date they were last saved. The game's numbered copies
     ("My save (v02)") count as one save. Type the number and press Enter.

  If your save has the game's usual name ("Manager - Club"), it finds your club by itself. Otherwise it
  asks once: type (part of) your club's name and pick it from the list.

  Then it reads the save. The FIRST read of a save takes about 3-4 minutes; the window shows progress.
  When it is done, the report opens in your browser.

  Your answers are remembered. Next time it starts on the same save straight away.


----------------------------------------------------------------------------------------------------------
 5. EVERYDAY USE
----------------------------------------------------------------------------------------------------------
  1. Start FM Advisor (desktop icon) before or while you play.
     For 5 seconds it shows "Press C to choose another save" - just wait to keep the same save.
  2. Leave the black window open (you can minimise it). It watches your save.
  3. Play. Whenever the game saves, the window says "new save detected - updating the report", and
     2-3 minutes later the report is new. The browser page reloads by itself every 10 seconds and stays
     on the page you were reading.
  4. Close the black window when you are done.

  Tip: save the game (Ctrl+S) when you want fresh advice, e.g. after the transfer window opens or before
  a big match. Autosaves work too.

  Closed the browser? Open report.html in the FM Advisor folder, or just restart the advisor.


----------------------------------------------------------------------------------------------------------
 6. THE REPORT, PAGE BY PAGE
----------------------------------------------------------------------------------------------------------
The menu at the top switches between pages. At the bottom of each page are previous / next buttons.

OVERVIEW
  One tile per page with the headline: your XI's average fit, your tactic, the weak links, the weakest
  position, your budget and best targets, the next opponent, training priorities and staff priority.
  Click a tile to open that page.

PRIORITIES - WEAK LINKS
  Starters, staff roles and training areas that are clearly below the rest of your club, worst first,
  with a quick fix for each. Fix these before strengthening areas that are already good.

YOUR TACTIC
  Every position in your tactic, with the roles with and without the ball, the player in it, how well
  he fits (1-20), a better option in your squad if there is one, and what to train. At the bottom your
  saved tactics are compared: which one suits your squad best.
  TACTIC SUGGESTIONS (same page): the advisor works out your tactic's style of play (one of FM27's ten:
  Gegenpress, Tiki-Taka, Vertical Tiki-Taka, Wing Play, Route One, Fluid / Direct Counter-Attack,
  Catenaccio, Park the Bus, Control Possession) and tries the shapes that suit that style with your squad:
    - a table of shapes with their squad fit (how well your best XI fits the roles) and depth;
    - the suggested setup: shape, roles with and without the ball, who plays where, and the style's team
      instructions - adjusted to your players where needed (e.g. no high line with slow centre-backs,
      whipped crosses for a striker who is strong in the air). Changed lines are highlighted with why;
    - "If you keep your shape": the same style applied to your own formation, as role changes per player.
    Both are drawn on pitches like the game's tactic screen - with and without the ball - with changed roles
    outlined in gold ("was ...") and dashed arrows showing where each player runs when the ball is lost.
    Each comes as a ready tactic.txt section to copy once you have set it up in the game.
  The style is read from the tactic's name (e.g. "Gegenpress 4-3-3"), from a "style:" line in tactic.txt,
  or the -PlayStyle option; otherwise the closest style to your instructions is used (the report says which).
  TRANSITION RISK (same page): when the ball is lost, every player first runs to his own out-of-possession
  position before anyone covers a gap. The advisor measures how far each player has to go between his two
  positions (switching flank and back-line spots filled from far away count most; a winger dropping into
  midfield counts nothing) and rates each tactic Low / Medium / High. Asymmetric and heavily rotating shapes
  score high: against counter-attacking teams the report names your most standard saved tactic to use
  instead, and the opponent scouting page warns when a fixture looks like that.

BEST XI
  Drawn on two pitches (with and without the ball), then a table with the strongest XI for your tactic: rating, ability stars, how familiar the position is to him
  (Natural / Accomplished / Competent...), the attributes that matter most in that position, and the
  best backup on the bench.

SQUAD STRENGTH BY POSITION
  Each position compared with the team average, and depth (how many players can cover it / how many
  you need).

SQUAD DEPTH
  A depth chart on the pitch: for every slot of your tactic the starter and the next two players by role
  fit (only players who can play there at least competently; a red "nobody" = no cover). Below it, per
  position, the best five with age, stars and role fit, flagged when they are 31+, 21 or younger, or their
  contract ends this season.

TRANSFER SUGGESTIONS
  For your weakest positions: players who would improve your XI and are realistic - they would talk to
  you, fit your wage structure and your budget. Per player: role fit, how big an upgrade he is, key
  attributes (scouted players only), ability and potential stars, interest (Likely / Doubtful), market
  value, estimated asking price (hover it for the reasoning), wage and contract.
  Players marked "scouted" are fully known; for the others send a scout before you bid.
  DEAL shows how he could come:
    Free agent      no club - only the wage matters.
    Free in summer  his contract ends this season. Under 24 and moving within the country: his club
                    can claim compensation, so not always completely free.
    Transfer        a fee within your transfer budget (read from the save; a budget of 0 means no fees).
    Loan            a young player (23 or under) outside the first XI at a bigger club. His club
                    usually pays part of the wage; the share shown is an estimate - negotiate it.
  Realism is judged against your club's reputation AND your best players' reputation: a player far
  above your best players won't come, a regular at a much bigger club won't drop down, and a top
  prospect at a bigger club will have better offers. Clubs with a modest reputation (under 5000) only
  get players from clubs in their own country. New wages must fit what is left of your wage budget.
  WHICH TACTIC: targets are picked for the roles of a tactic. With tactic suggestions you choose at the
  top of the page between "Suggested tactic", "Your shape, suggested roles & instructions" and "Your
  current tactic" - if you don't want to change your tactic, pick the last one. The choice is remembered.

SIGNINGS FOR THE FUTURE
  Young players (21 or younger) whose potential reaches your first-team level.

UNDERVALUED PLAYERS
  Players whose value or reputation is well below what their ability is worth - cheaper and easier to
  persuade than they should be.

OPPONENT SCOUTING
  For each upcoming opponent (see chapter 9): their likely formation, their XI against yours in stars,
  a game plan (mentality, line, pressing, where to attack), line-up tweaks, their key players, and who
  has the edge in each area (pace, in the air, midfield, work rate, flanks). "Their likely XI" folds out.

MATCH ENGINE
  What the FM27 match engine rewards and punishes, from Sports Interactive's notes and community engine
  tests (speed, jumping reach and stamina matter most; sharpness and familiarity beat fine-tuning;
  back-three, direct tactics test best), with your best outfield 10 compared with clubs of your level
  on the attributes that count. The numbers are rough and can change with patches.

TRAINING
  Team focus: each training area compared with similar players, and which areas to add extra sessions
  for. Below it, a card for every player, grouped by goalkeepers / defenders / midfielders / attackers:
    - his rating for his position (big number and bar), ability and potential stars
    - his role in your tactic, and "room to grow" when his potential is clearly higher than his ability
    - BEST AT: his strongest attributes for the position
    - TRAIN: the attribute holding him back most - set this as his individual training focus in the game
      (Player > Training > Individual Focus); "also behind" lists the next weak spots
    - notes on training intensity (young players, veterans, low natural fitness)

TACTICAL EFFECTIVENESS
  Training and set-ups that make your tactic and team instructions work better on the pitch.

DEVELOPMENT SQUADS
  Your reserve and youth players: who to loan out, who is ready for first-team minutes, who to keep
  developing, and what each should work on.

YOUTH ACADEMY
  Every player aged 21 or younger (first team included), split into U21 and U19, measured against the
  weakest starter in his best position: Ready now, Future starter (with a rough number of seasons),
  Squad player or Unlikely to start - with the pathway (minutes, loan, U19 football), his training focus
  and, when the starter is 30+, a note that he is the natural successor.

SQUAD PLANNING
  - Keep and develop: starters up to 29 and youngsters with first-team potential.
  - Renew contracts: key players whose contract ends this season or next.
  - Succession: starters aged 31+ and the youngster who could take over (or none - buy one).
  - Sell, loan out or let go: older squad players and those without a first-team future, by wage.
  - Prospects to buy: per position with nobody coming through from your academy (or an ageing starter,
    thin depth or a weak link), realistic young players.
  - Forward planning: once more than half of the league season is played, your squad is compared with
    the league you are closest to joining - the one above if you are in the top half, otherwise the one
    below - position by position (typical best player per club there). Going up: what to upgrade, and
    realistic targets already at that level. Going down: who will want to leave and the wage risk.
    The league, the season's rounds and today's date are read from the save. The save has no league
    table I can read, so your position is estimated from squad strength: pass -LeaguePosition 3 for your
    real one, and -GameDate 2027-01-06 if the estimated date is off. A league that isn't playable in
    your save is estimated from the clubs just above / below yours in reputation.

TACTICAL FAMILIARITY
  How quickly the team will learn your tactic: starters playing out of position, and the coaches that
  speed it up.

BACKROOM STAFF
  Each staff role rated from your coaches' attributes, the weakest roles first, and better coaches you
  could sign.

DATA READ
  What the advisor read from the save (players, staff, clubs, tactics...) and what it could not.


----------------------------------------------------------------------------------------------------------
 7. HOW TO READ THE NUMBERS AND STARS
----------------------------------------------------------------------------------------------------------
  RATINGS 1-20     How well a player fits a position or role in YOUR tactic, from the attributes that role
                   needs with the ball (60%) and without it (40%), plus what your team instructions ask.
                   Green 15+ = strong, yellow 12-15 = decent, red below 12 = weak. The bar shows it too.

  STARS            Ability and potential, like the game's coach reports, relative to YOUR club:
                   3 stars = a typical first-team player at your club, 5 stars = far above.
                   For other clubs' players the role fit is also shown in stars when they are not scouted.

  "scouted"        Your club knows this player fully (you scouted him, or he is in a league you know well).
                   You see his exact role fit, upgrade and attributes. Unscouted players show stars and
                   words ("upgrade", "scout to see"), so the report never tells you more than the game.

  INTEREST         Likely / Doubtful / Unlikely: would he talk to a club of your reputation?
  ASKING PRICE     An estimate: more for key players and long contracts, less near the end of a contract.
  POSITION         Natural, Accomplished, Competent, Unconvincing, Awkward - as on the game's position screen.
  WEAK LINK        Clearly below the rest of the club (well outside the normal spread).
  CLUB NAMES       Read from the save, as the game names them (short names, e.g. "Man City"). Women's teams are
                   marked "(women)"; "Free agent" = no contract. A rare "club #123" is a record that couldn't be read.


----------------------------------------------------------------------------------------------------------
 8. TELLING THE ADVISOR ABOUT YOUR TACTICS  (tactic.txt)
----------------------------------------------------------------------------------------------------------
The advisor reads from the save which tactics you have, their order and mentality. The save does not
store the exact roles and team instructions in a readable way, so for exact advice you describe your
tactic once in a small text file:

  FM Advisor\saves\<your save name>\tactic.txt          (Start menu > FM Advisor - open folder)

That file is created the first time a save is read. Open it with Notepad. "tactic-example.txt" in the
FM Advisor folder shows a complete example. The format:

  name: 4-3-3 Possession              <- exactly as the tactic is called in the game
  mentality: Positive
  style: Control Possession          <- optional: the FM27 style of play, for the tactic suggestions
  GK;  BGK; SK                        <- position; role with ball; role without ball; player (optional)
  DR;  IWB; FB;  Hansen
  AMR>MR; W; WMF                      <- AMR with the ball, MR without
  ...                                 (11 lines)

  in possession:
  Tempo: Lower                        <- team instructions, as written in the game
  out of possession:
  Line of Engagement: High Press

  - Players are optional: name them to fix who plays where; leave them out and the advisor picks the
    best fit from your squad. The surname is enough; accents don't matter.
  - Add one "name:" section per tactic. Save the file - the report updates at the next game save
    (or restart the advisor).
  - Without a section the tactic is still used, with approximate roles.
  - The report plans for your FIRST tactic. Choose another with the option -UseTactic 2 (or part of its
    name), see chapter 13.


----------------------------------------------------------------------------------------------------------
 9. SCOUTING YOUR NEXT OPPONENTS  (fixtures.txt)
----------------------------------------------------------------------------------------------------------
The save's fixture list can't be read, so list your next matches in

  FM Advisor\saves\<your save name>\fixtures.txt

one match per line:   date; opponent; H/A; competition
  18 Feb 2034; Honka; A; Friendly
  26 Feb 2034; Arendal; A; Norwegian Cup Fourth Round

The advisor scouts the first three lines. Delete a line once the match is played. The opponent can be
written without accents (Bodo/Glimt); if a name isn't found the report says so.


----------------------------------------------------------------------------------------------------------
10. CLUB COLOURS
----------------------------------------------------------------------------------------------------------
Give the report your club's colours: click "Club colours" at the top right of the report and pick a
main colour and a second colour. The page changes straight away; "Default look" goes back.
The choice is kept in that browser.

To keep them in the advisor itself (e.g. when you use another browser), start it once with the option
   -ClubColors "#0B2A6F,#FFFFFF"        (main colour, second colour as hex codes)
They are remembered per save. (The save itself does not hold the club colours in a readable form.)


----------------------------------------------------------------------------------------------------------
11. SWITCHING TO ANOTHER SAVE
----------------------------------------------------------------------------------------------------------
  - Press C during the first 5 seconds after starting, or
  - Start menu > FM Advisor > "FM Advisor - choose another save" (or "Choose another save.bat").
It asks whether to keep the save folder, then lists the saves. Each save keeps its own tactics,
fixtures, club and colours.


----------------------------------------------------------------------------------------------------------
12. SPORTING DIRECTOR MODE
----------------------------------------------------------------------------------------------------------
Play FM27 as your club's sporting director instead of its manager. You run transfers, loans, contracts,
the academy and the backroom staff, and you hire and fire the head coach. The head coach picks the team,
sets the tactics, runs training and takes the matches.

START IT
  Desktop > "FM Advisor - Sporting Director" (or "Start FM Advisor (sporting director).bat", on a Mac the
  .command file of the same name). It is the normal advisor with -SportingDirector added.

SET THE ROLE UP IN THE GAME (once)
  FM27 has no scripting for mods, so the role is built from the game's own tools:
  1. The head coach is your Assistant Manager. On paper you stay the manager. Keep the one you have or
     hire one from the shortlist on the Sporting director page (Staff > Recruitment).
  2. Staff > Responsibilities: give the Assistant Manager training (team and individual), match
     preparation, team talks, the pre- and post-match press conferences, friendlies and the reserve and
     youth matches.
  3. Keep transfers, contracts (first team and youth), releasing players and hiring and firing staff for
     yourself. Scouting can go to your chief scout.
  4. Before every match go on holiday (FM menu > Holiday) until the day after it, with "Use current
     tactics" and "Use current match selection" unticked and without letting the assistant make transfer
     or contract decisions. The coach then picks his own XI and tactic. Work on transfers, contracts and
     staff between matches.
  5. Don't pick the team or change the tactic yourself, or you are the coach again.
  6. The board still judges results and can sack you (the manager on paper). Replace a failing coach in
     time, as a real director would.

WHAT CHANGES IN THE REPORT
  - A new first page, "Sporting director":
      your head coach: his coaching rating (Tactical Knowledge counts most, then Tactical, Man
        Management, Motivating, Authority, Adaptability, Working With Youngsters), how he wants to play
        (from his hidden tactical tendencies in the save: attacking intent, pressing, tempo, directness,
        width, defensive line, rotation...), how well your squad suits that style, and a verdict:
        Keep him / Under review / Replace him
      a head coach shortlist: coaches a club of your reputation can get, with their style
      your to-do list: signings, renewals, sales, loans and staff to hire
      how to set the role up (the steps above)
  - Transfer suggestions get a "Your head coach's style" tab: targets for a tactic in the coach's style,
    next to targets for the club's current tactic.
  - The tactic, opponent scouting, training, tactical familiarity and match engine pages are left out:
    they are the coach's job.

WHO IS THE HEAD COACH
  Your best Assistant Manager (by the rating above). To pick another one, add -HeadCoach and part of his
  name to the powershell line of the launcher, e.g.  -SportingDirector -HeadCoach "Rushfeldt"

WHEN THE SAVE DOESN'T HAVE THE STAFF
  The save only holds full attributes for your own club's staff (and sometimes not even those), so
  coaches at other clubs can't be rated from it. Add them from the game: Staff > Staff Search, filter on
  Assistant Managers / managers, pick a view with the coaching and mental attributes, press Ctrl+P, choose
  "Web Page" and save it as coaches.html in the exports folder inside FM Advisor. Do the same on your own
  Staff screen as mystaff.html if your head coach isn't found. The next update uses them.


----------------------------------------------------------------------------------------------------------
13. OPTIONS
----------------------------------------------------------------------------------------------------------
Options change how the advisor works. To use one every time, open "Start FM Advisor.bat" in the FM Advisor
folder with Notepad and add it at the end of the powershell line, before %*. Example:
   powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0FM-Advisor.ps1" -UseTactic 2 -MaxAge 27 %*

  -UseTactic 2               plan for your 2nd tactic (or part of its name, e.g. -UseTactic tiki)
  -PlayStyle gegenpress      style of play for the tactic suggestions: gegenpress, tiki-taka,
                             vertical-tiki-taka, wing-play, route-one, fluid-counter, direct-counter,
                             catenaccio, park-the-bus, control-possession (default: from the tactic)
  -Budget 25M                transfer budget to plan with (default: read from the save)
  -MaxValue 15M              hide transfer targets worth more than this
  -MaxAge 27                 hide transfer targets older than this
  -YouthAge 19               max age for "Signings for the future" (default 21)
  -ShowUnlikely              also list targets who probably wouldn't talk to you
  -WageStretch 1.5           targets may earn up to 1.5 x your current top wage (default 1.3)
  -Opponent "Molde","Brann"  scout these clubs instead of the ones in fixtures.txt
  -LeaguePosition 3          your current league position, for the promotion / relegation planning
                             (default: estimated from squad strength)
  -GameDate 2027-01-06       today's in-game date, if the one estimated from the save is off
  -ShowNumbers               show exact numbers for all players, also unscouted ones (spoils the scouting)
  -ClubColors "#hex,#hex"    report colours for this save (chapter 10)
  -ClubId 1126               your club's id, if the advisor can't find your club
  -Setup                     choose the save folder and save again
  -Once                      build the report once and stop (no watching)
  -NoBrowser                 don't open the browser
  -PollSeconds 10            how often to check for a new save (default 5 seconds)
  -SportingDirector          sporting director mode (chapter 12)
  -HeadCoach "name"          sporting director mode: who your head coach is (default: your best Assistant Manager)
  -Exports                   old mode: read Ctrl+P web-page exports from the exports folder instead of a save


----------------------------------------------------------------------------------------------------------
14. WHERE YOUR FILES ARE
----------------------------------------------------------------------------------------------------------
In the FM Advisor folder (default Documents\FM Advisor):

  report.html                 the report - open it in any browser
  settings.json               your save folder, chosen save, club and colours per save
  saves\<save name>\          tactic.txt and fixtures.txt for that save (yours to edit)
  save-cache\                 data read from each save - safe to delete, it is rebuilt
  tactic-example.txt          an example tactic description
  README.txt                  this guide

Using it on another computer: install it there too, or copy the whole folder. Settings point at the save
folder of the first computer, so it asks again if that folder doesn't exist there.


----------------------------------------------------------------------------------------------------------
15. PROBLEMS AND QUESTIONS
----------------------------------------------------------------------------------------------------------
"No save folder found"
  Press B and browse to the folder with your .fm files (Documents\Sports Interactive\Football Manager 27
  \games), or paste its path.

The window closes straight away / an error in red
  Start it with "Start FM Advisor.bat" in the FM Advisor folder: the window then stays open so you can
  read the message.

"Could not find your club"
  Start again and type your club's name when asked, or use the option -ClubId.

It takes minutes after every save
  Reading a save is heavy work (the save is about 100 MB of packed data). 2-4 minutes is normal. The old
  report stays visible meanwhile.

A player in my tactic.txt is "not found in the save's squad"
  Check the spelling (surname is enough). Players who joined very recently are sometimes not readable;
  the slot then shows the best fit instead.

Exact numbers are missing for a player I scouted
  The report uses the last save: save the game once more. Players with only part of their attributes
  scouted still show as stars.

The report doesn't change
  Is the black window still open? It only watches while it runs. Check that the game saved to the save
  the advisor follows (the window shows "Reading <save name>").

Can it harm my save?
  No. It copies the save to a temporary folder, reads the copy, and deletes the copy afterwards.
