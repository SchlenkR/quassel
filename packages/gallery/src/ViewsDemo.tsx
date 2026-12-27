import { useState } from "react";
import { ChatInputToolbar, ChatMessages, ChatPanel, DETAIL_MODES, DetailModeSwitch, type DetailMode, type Message } from "@schlenkr/quassel";
import { useFakeAgent } from "./fakeAgent";
import { research, steps } from "./samples";
import { Check, Stage } from "./Stage";
import { describeTool } from "./ToolDemo";

const history: readonly Message[] = [...steps, ...research.map((message) => ({ ...message, closed: true }))];

export function ViewsDemo() {
  const { messages, running, agent } = useFakeAgent();
  const [modes, setModes] = useState<readonly DetailMode[]>(DETAIL_MODES);
  const [chosen, setChosen] = useState<DetailMode>("grouped");
  const [stepDetails, setStepDetails] = useState(true);
  const [groups, setGroups] = useState(true);
  const [copy, setCopy] = useState(true);
  const [attachments, setAttachments] = useState(true);
  const [input, setInput] = useState(true);
  const mode = modes.includes(chosen) ? chosen : modes[0];
  const toggle = (entry: DetailMode) => {
    const next = DETAIL_MODES.filter((candidate) => (candidate === entry) !== modes.includes(candidate));
    if (next.length > 0) setModes(next);
  };
  return (
    <Stage demo="views" controls={<>
      <div aria-label="Views on offer" className="control" role="group">
        <span>Views on offer</span>
        <div className="chips">
          {DETAIL_MODES.map((entry) => <button aria-pressed={modes.includes(entry)} key={entry} onClick={() => toggle(entry)} type="button">{entry}</button>)}
        </div>
      </div>
      <Check checked={stepDetails} label="Open steps" onChange={setStepDetails} />
      <Check checked={groups} label="Open groups" onChange={setGroups} />
      <Check checked={copy} label="Copy" onChange={setCopy} />
      <Check checked={attachments} label="Attach files" onChange={setAttachments} />
      <Check checked={input} label="Write" onChange={setInput} />
    </>}>
      <ChatPanel
        className="panel"
        composer={
          <ChatInputToolbar
            attachments={attachments}
            disabled={!input}
            onSend={(text) => agent.send(text)}
            onStop={() => agent.stop()}
            rows={1}
            running={running}
            toolbarLeft={modes.length > 1 && <><DetailModeSwitch mode={mode} modes={modes} onChange={setChosen} /><span className="view-name">{mode}</span></>}
          />
        }
        maxWidth={760}
        scrollOnSend
      >
        <ChatMessages
          describeTool={describeTool}
          detailMode={mode}
          groupsExpandable={groups}
          messageActions={{ copy, copyFormatted: copy }}
          messages={[...history, ...messages]}
          running={running}
          showTimestamps
          stepsExpandable={stepDetails}
          timestampOptions={{ timeZone: "UTC" }}
        />
      </ChatPanel>
    </Stage>
  );
}
