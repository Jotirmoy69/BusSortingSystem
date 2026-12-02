# School Bus Management System — User Manual

This manual covers the daily workflow for configuring routes, assigning buses, displaying shift tables, exporting reports, and using spoken announcements. The application has three shifts: **Morning**, **Day**, and **College**.

## 1. Start with settings

Before making assignments, open **Settings** and review the data used by the shifts:

1. Confirm that the buses you need are present and active.
2. Check bus capacity and gender information because these values can affect allocation and spoken announcements.
3. Review the stands and routes for each shift. Check spelling carefully: saved stand-name voice clips need to match the stand shown in the assignment.
4. Configure audio clips under **Audio** if you want spoken announcements.

Changes in settings can affect future assignments. Review existing tables after changing routes, stands, or bus details.

## 2. Home dashboard

Home provides the current assignment overview and shift selector. Select **Morning**, **Day**, or **College** to change the table shown on Home. The selected shift is also used by the play action when no separate preview window is open.

The Home toolbar includes these actions:

- **Manual:** Open the manual assignment workflow.
- **Automatic:** Open the automatic assignment workflow.
- **Display (eye icon):** Choose a shift and open its assignment table in a separate window.
- **Export PDF:** Choose a shift and save an assignment PDF.
- **Play (triangle icon):** Play the announcement for the active assignment table.
- **Settings (more icon):** Open application settings.

## 3. Manual assignment

Use Manual when you want to decide which bus serves each stand.

1. Open **Manual**.
2. Select the shift: **Day**, **Morning**, or **College**.
3. Choose an available bus and the stand or stands it will serve using the dropdowns and controls on the page.
4. Set the assignment details shown by the form, including gender where applicable.
5. Add the assignment and review it in the table.
6. Use the row actions to edit or remove an assignment when those controls are available.
7. Repeat until the table reflects the planned service.

Use the shift tabs to review each shift's assignments. Assignment availability and route data may differ by shift.

## 4. Automatic assignment

Use Automatic when you want the system to distribute configured stands across available buses.

1. Open **Automatic**.
2. Select the intended shift.
3. Review the route, stand, and bus information used for that shift.
4. Start the automatic assignment process using the page's action button.
5. Review the generated table. Correct any result that needs a manual adjustment.

If expected buses or stands are missing, check that they are configured and active in Settings. Confirm capacity and route data before running allocation again.

## 5. Open a table in a separate preview window

The preview window is useful for showing assignments on a second monitor or to a group.

1. On Home, click the **eye/display** button.
2. Choose **Morning Shift**, **Day Shift**, or **College Shift**.
3. The chosen assignment table opens in a separate window. The Home shift selection does not change the shift shown in that window.
4. To announce the displayed table, return to Home and click the **play** button. While a preview window is open, playback should use the assignments shown in the preview window, regardless of the shift selected on Home.
5. Close the preview window when finished. The Home play button then returns to using the shift selected on Home.

If several preview windows are open, the active preview is the one most recently focused. Close an outdated preview to avoid showing or announcing the wrong shift.

## 6. Export an assignment PDF

PDF export is separate from the live preview window.

1. On Home, click **Export PDF** (document icon).
2. Choose the shift to export.
3. Choose a save location and filename in the file dialog.
4. Open the saved PDF to review or print it.

The separate preview is for showing a live table. The PDF action creates a file on disk.

## 7. Set up the Audio library

Open **Settings → Audio** to create clips used by spoken announcements. Clips are saved locally on this device.

### Record a clip

1. Click **Record voice** and speak the word or phrase clearly.
2. Click **Stop recording** when finished. The waveform appears for review.
3. Choose the assignment type and the specific value, such as a stand or number digit.
4. Drag the waveform selection edges to trim unwanted silence or speech. Keep the spoken word intact.
5. Adjust **Volume**, **Speed**, and **Pitch** with their sliders if needed.
6. Preview the selection, then save the clip.

Allow microphone access in Windows if prompted. If recording does not begin, check the microphone connection and app permission.

### Upload a clip

1. Click **Upload audio** and select an audio file.
2. Choose the assignment type and specific word, phrase, stand, or digit.
3. Trim and adjust the clip as needed.
4. Preview it and save it.

### Assignment types

- **Greeting:** The opening announcement. A Greeting clip is required to start playback.
- **A configured stand:** Select the stand name the clip speaks.
- **A bus-number digit:** Select one digit, 0–9. Multi-digit bus numbers are spoken one digit at a time.
- **The word “Bus”:** Spoken between a stand and bus number when the clip is available.
- **For girls / For boys:** The gender phrase used for an assignment when its gender can be determined.
- **Custom word or phrase:** Additional text spoken after the greeting, such as an instruction to students.

### Manage saved clips

The Saved clips list shows each clip and its assignment. Use the search field to find a clip by its saved name or assignment type; for example, search for a stand name such as **Aryabhat**. Use the icon buttons to preview, edit, or delete a clip. Editing lets you correct a trim that was too short, change its assignment, or adjust playback settings. Deleting removes the saved clip from this device.

## 8. Spoken announcement order and missing clips

Playback begins with the Greeting clip, then any saved custom phrase clips, followed by each bus assignment. For each assignment, the system uses the available stand-name clip, the “Bus” clip, each bus-number digit clip, and the applicable gender phrase.

The sequence can only speak words that have matching saved clips. If a stand or number does not have a clip, add it under Settings → Audio. When the gender cannot be determined because boys and girls are mixed, the app reports that the gender audio is not selected instead of choosing a boys' or girls' phrase. If gender is known but its audio clip is missing, add the matching **For girls** or **For boys** clip.

## 9. Troubleshooting

| Problem | What to check |
| --- | --- |
| No assignments appear | Confirm the selected shift has assignments and that buses and stands are active in Settings. |
| Preview shows the wrong shift | Close the preview and open the intended shift from Home. If multiple previews are open, focus or close the correct one. |
| Play button reports no assignments | Check whether a preview window is open. If it is, confirm that the preview table contains assignments; if not, select a populated shift on Home. |
| No sound is audible | Confirm a Greeting clip exists, system output volume is on, clip volume is above zero, and the clip has a valid trim range. Try its preview icon in Audio settings. |
| A stand name is not spoken | Save a stand clip whose name matches the displayed stand. Check spelling and spacing. |
| A number is incomplete | Save a clip for every digit used by the bus number. |
| Gender audio is missing | Confirm the assignment's gender information and save the corresponding **For girls** or **For boys** clip. Mixed-gender assignments do not select either phrase. |
| Microphone recording fails | Allow microphone access in Windows, check the selected input device, and restart the app after changing permissions. |
| PDF export fails | Choose a writable folder and confirm the selected shift contains assignments. |

## 10. Good operating habits

- Verify routes, stands, bus availability, and capacity before assigning.
- Review the table before opening a preview or exporting a PDF.
- Use clear, short recordings with a little breathing room at the beginning and end; trim excess silence in the waveform editor.
- Preview each saved clip after editing it.
- Close preview windows that are no longer in use so the displayed shift stays clear.
- Keep a separate backup of important assignment reports and audio source files.
