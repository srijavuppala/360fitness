from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph,
    Spacer, Table, TableStyle, PageBreak, KeepTogether)

GREEN = colors.HexColor("#2e5233"); SAGE = colors.HexColor("#e3ecdc"); INK = colors.HexColor("#1b1f1a"); MUTED = colors.HexColor("#5d6659")
H1 = ParagraphStyle("h1", fontName="Helvetica-Bold", fontSize=18, textColor=GREEN, spaceBefore=6, spaceAfter=8)
H2 = ParagraphStyle("h2", fontName="Helvetica-Bold", fontSize=12.5, textColor=INK, spaceBefore=10, spaceAfter=4)
B = ParagraphStyle("b", fontName="Helvetica", fontSize=10, leading=14.5, textColor=INK, spaceAfter=5)
SM = ParagraphStyle("sm", parent=B, fontSize=8.5, leading=12, textColor=MUTED)
BL = ParagraphStyle("bl", parent=B, leftIndent=12, bulletIndent=2, spaceAfter=2)
CELL = ParagraphStyle("c", parent=B, fontSize=9, leading=12.5, spaceAfter=0)
CELLB = ParagraphStyle("cb", parent=CELL, fontName="Helvetica-Bold", textColor=colors.white)

def bullets(items): return [Paragraph(i, BL, bulletText="\u2022") for i in items]
def table(rows, widths, head=True):
    data = [[Paragraph(str(c), CELLB if (head and r == 0) else CELL) for c in row] for r, row in enumerate(rows)]
    t = Table(data, colWidths=widths, repeatRows=1 if head else 0)
    st = [("VALIGN",(0,0),(-1,-1),"TOP"),("GRID",(0,0),(-1,-1),0.4,colors.HexColor("#c9d3c3")),
          ("TOPPADDING",(0,0),(-1,-1),5),("BOTTOMPADDING",(0,0),(-1,-1),5)]
    if head: st += [("BACKGROUND",(0,0),(-1,0),GREEN)]
    st += [("BACKGROUND",(0,i),(-1,i),SAGE) for i in range(2,len(rows),2)]
    t.setStyle(TableStyle(st)); return t

def page(c, d):
    c.saveState()
    c.setFillColor(GREEN); c.rect(0, A4[1]-12*mm, A4[0], 12*mm, fill=1, stroke=0)
    c.setFillColor(colors.white); c.setFont("Helvetica-Bold", 9)
    c.drawString(18*mm, A4[1]-8*mm, "360 Fitness  |  Product Feature Overview")
    c.drawRightString(A4[0]-18*mm, A4[1]-8*mm, "Version 1 (MVP)  -  December 2026")
    c.setFillColor(MUTED); c.setFont("Helvetica", 8)
    c.drawString(18*mm, 10*mm, "Internal document. Not medical advice. Estimates only.")
    c.drawRightString(A4[0]-18*mm, 10*mm, "Page %d" % d.page)
    c.restoreState()

def cover(c, d):
    c.saveState()
    c.setFillColor(GREEN); c.rect(0, 0, A4[0], A4[1], fill=1, stroke=0)
    c.setFillColor(colors.HexColor("#8fb996")); c.circle(A4[0]-30*mm, A4[1]-40*mm, 60*mm, fill=1, stroke=0)
    c.setFillColor(colors.white); c.setFont("Helvetica-Bold", 38); c.drawString(24*mm, 170*mm, "360 Fitness")
    c.setFont("Helvetica", 18); c.drawString(24*mm, 158*mm, "Product feature overview and use cases")
    c.setFont("Helvetica", 11)
    for i, line in enumerate(["Version 1 (MVP)  -  Prepared December 2026", "Audience: founder, product and engineering",
                              "Status: draft for review"]):
        c.drawString(24*mm, (140-7*i)*mm, line)
    c.setFont("Helvetica", 8.5)
    c.drawString(24*mm, 20*mm, "360 Fitness gives general estimates from standard formulas. It does not give medical advice.")
    c.restoreState()

doc = BaseDocTemplate("360-Fitness-Product-Feature-Overview.pdf", pagesize=A4, leftMargin=18*mm, rightMargin=18*mm,
    topMargin=22*mm, bottomMargin=18*mm, title="360 Fitness - Product Feature Overview", author="360 Fitness team")
fr = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")
doc.addPageTemplates([PageTemplate(id="cover", frames=[fr], onPage=cover, autoNextPageTemplate="body"),
                      PageTemplate(id="body", frames=[fr], onPage=page)])
W = doc.width
S = []
S += [PageBreak()]

S += [Paragraph("1. What this document is", H1),
 Paragraph("This document explains, in plain language, what a person can do in version 1 of 360 Fitness and how the parts fit together. "
  "It is written for the founder and product reviewers. A short technical section at the end covers how it is built and how it is tested.", B),
 Paragraph("360 Fitness helps adults set a daily calorie goal, log what they eat, track workouts, and keep their health information private. "
  "Everything it shows is a <b>general estimate</b>, not medical advice.", B),
 Paragraph("Version 1 at a glance", H2),
 table([["Area","What the person gets","Status"],
  ["Onboarding","Five short questions, then a personal daily calorie and nutrient estimate","Built"],
  ["Health conditions","A simple list of conditions that adjusts how the goal is shown; editable any time from Today","Built"],
  ["Daily goal","Calories, protein, carbs and fat, shown on the Today screen","Built"],
  ["Meal logging","Search foods, pick a portion, log in a few taps, edit or undo","Built"],
  ["Workouts","Log sessions and see weekly progress","Built"],
  ["Privacy and data","Download my data, remove health answers, see who opened my record","Built"],
  ["Account deletion","Delete the account and every record that belongs to it","Built"],
  ["Meal scan (barcode and photo)","Add food by scanning","Planned, next release"],
  ["Meal prep","Weekly meal plans and shopping lists","Not in version 1"]],
  [W*0.22, W*0.58, W*0.20])]

S += [Paragraph("2. Use cases", H1),
 Paragraph("Each use case says who it is for, what they do, and what they see. Screen names match the app.", B)]
def uc(title, who, steps, result, note=None):
    out = [Paragraph(title, H2), Paragraph("<b>For:</b> " + who, B)]
    out += bullets(steps)
    out += [Spacer(1,3), Paragraph("<b>Result:</b> " + result, B)]
    if note: out += [Paragraph(note, SM)]
    return out

S += uc("UC1  Get a personal daily calorie goal (onboarding)", "Anyone who has just created an account.",
 ["Create an account. The app opens the onboarding questions straight away.",
  "Step 1: choose Female or Male, and type your age (adults 19 and over).",
  "Step 2: type your height, current weight and goal weight, in pounds and feet or in kilograms and centimetres. If the goal is lower or higher, choose a pace: gentle, steady or faster.",
  "Step 3: choose a usual day: mostly sitting, lightly active, active or very active (not counting workouts).",
  "Step 4: choose any health conditions that apply, or None of the above, or Prefer not to disclose. Consent text is shown here.",
  "Step 5: see the estimate and tap Save and start."],
 "The Today screen shows the daily calories and the protein, carbs and fat targets. New accounts no longer start with a fixed 2,000 calories.",
 "Rules: ages under 19 are not supported. The pace is limited so a goal never asks for more than a safe weekly change. No questions about pregnancy are asked, because the app gives estimates only.")

S += uc("UC2  Health conditions adjust the estimate", "A person with a kidney, diabetes, blood pressure, liver, thyroid or heart condition, or another condition.",
 ["Tick the conditions during onboarding, or tap <b>Review my health answers</b> on the Today screen at any time.",
  "Save. The goal is worked out again and the Today screen updates."],
 "The goal reflects the condition in a simple, visible way, with a short note that it is an estimate to check with their doctor or dietitian.",
 None)
S += [table([["Condition chosen","What changes in the estimate"],
  ["Kidney-related","Protein is set lower than usual (about 0.8 g per kg of body weight) and shown as a normal number. Weight is kept steady instead of losing or gaining. A note says needs can be higher, for example on dialysis, so check with the care team."],
  ["Diabetes","Carbohydrates are marked with * to say a personal target may be needed. Calories stay."],
  ["High blood pressure, liver, thyroid, heart, other","A reminder note only. No numbers change."],
  ["None of the above","General estimate, no note."],
  ["Prefer not to disclose","General estimate, with a note that health was not taken into account."]],
  [W*0.28, W*0.72]), Spacer(1,4),
  Paragraph("The kidney protein figure is a product default chosen by the team. It should be reviewed by a registered dietitian before real patients rely on it.", SM)]

S += uc("UC3  Log a meal", "Anyone tracking food.",
 ["On Today, tap <b>Add food</b>, or open the Meals tab.", "Choose Breakfast, Lunch, Dinner or Snack.",
  "Tap a suggested food, tap a recent food, search the built-in list, or type your own food with calories.",
  "Pick a portion size. Tap Undo straight away if it was a mistake. Edit or remove later from the list."],
 "The calories left for the day and the protein, carbs and fat bars update immediately.")

S += uc("UC4  Track a workout", "Anyone who wants to see weekly activity.",
 ["Tap <b>Start a workout</b> or <b>See your week</b> on Today.", "Log a quick session or create your own workout."],
 "Today shows sessions completed and progress toward the weekly workout target.")

S += uc("UC5  Download my data", "A person who wants a copy of what the app stores about them.",
 ["Open More, then <b>Privacy and your data</b>.", "Tap <b>Download my data</b>."],
 "A single file holds the account, goals, health answers, meals and workouts. On a computer it downloads; on a phone the share sheet opens.")

S += uc("UC6  Remove my health information (withdraw consent)", "A person who no longer wants to share conditions.",
 ["Open Privacy and your data, then tap <b>Remove my health information</b>."],
 "All health answers are deleted. The daily goal returns to a general estimate. Goals, meals and workouts stay.")

S += uc("UC7  See who opened my record", "A person who wants to check access.",
 ["Open Privacy and your data and read <b>Who opened my record</b>."],
 "A plain list of recent events, such as signing in, saving health answers or downloading data, with the time and who did it.")

S += uc("UC8  Delete my account", "A person who wants to leave.",
 ["Open More (or Privacy and your data) and tap <b>Delete account</b>.", "Enter your password to confirm. Accounts made with Google type DELETE instead."],
 "The account and every record that belongs to it are permanently deleted and the person is signed out. This cannot be undone.")

S += [Paragraph("3. Privacy and trust", H1),
 Paragraph("360 Fitness is a consumer wellness app. These are the commitments built into version 1.", B)]
S += bullets(["Health answers are optional, need consent, and can be removed at any time.",
 "Names, emails, notes and health answers are encrypted when stored on the server.",
 "Only the signed-in person can see their own record. Every access is written to an audit log the person can read.",
 "Sessions end after 15 minutes of inactivity.",
 "No data is sold or used for advertising.",
 "Account deletion and data download are available inside the app, which store rules such as Google Play also expect.",
 "All screens carry a short notice that results are estimates and not medical advice."])
S += [Paragraph("Before a public launch the team still needs a published privacy policy, a Terms of Use page and review by a qualified lawyer. "
  "This document is not legal advice.", SM)]

S += [Paragraph("4. Technical summary", H1),
 table([["Part","How it works"],
  ["Mobile app","Expo and React Native with TypeScript. Runs on Android, iOS and the web. Screens are grouped by feature (onboarding, today, nutrition, health, account)."],
  ["API","Express 5 on Node, with a SQLite database and validation. Sensitive fields are encrypted. All app data goes through the API."],
  ["Calculation","Pure functions using the 2023 Dietary Reference Intake energy equations. Macros are 18% protein, 30% fat and the rest carbohydrate. Weight change per week is capped."],
  ["Onboarding gate","A new account has no saved goal. The app checks this once after sign-in and sends the person to onboarding. Saving the first goal ends it."],
  ["Demo mode","The web demo keeps data in the browser, so it can be shared safely with made-up data only."]],
  [W*0.22, W*0.78]),
 Paragraph("How it is tested", H2)]
S += bullets(["The app has over 100 automated tests, for example the guide's test case (a 30-year-old woman, 155 cm, 50 kg, inactive gets 1,847 kcal).",
 "Kidney and diabetes rules, onboarding validation, unit conversion, privacy helpers and the demo account all have tests.",
 "The API has 40 tests covering sign-in, ownership, encryption, export and account deletion.",
 "Run them with: <font face='Courier'>npm test</font> inside apps/mobile or apps/api."])

S += [Paragraph("5. Next steps", H1)]
S += bullets(["Meal scan: barcode lookup first, photo recognition second.",
 "Saved meals and logging several foods at once, as in MyFitnessPal.",
 "Dietitian review of the kidney protein default and the condition notes.",
 "Privacy policy, Terms of Use and legal review before the Play Store release."])
doc.build(S)
