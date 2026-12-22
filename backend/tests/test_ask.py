"""
test_ask.py - the terminal tool `python -m app.ask` (ask.py), with the AI swapped for a stub.
"""

import asyncio

from app import ask, llm


def run(settings, questions):
    return asyncio.run(ask.ask_questions(settings, questions))


def test_each_question_is_a_fresh_chat_and_the_answer_is_printed(settings, calls, capsys):
    calls.reply = "Nexora is a three-agent tool.\n\n- Planner\n- Executor"

    code = run(settings, ["What is Nexora?", "Why hire him?"])

    out = capsys.readouterr().out
    assert code == 0
    assert "[1/2] Visitor: What is Nexora?" in out
    assert "[2/2] Visitor: Why hire him?" in out
    assert "Nexora is a three-agent tool." in out
    # Leo remembers nothing between questions: each call carries exactly one message.
    assert [c["messages"] for c in calls.log] == [
        [{"role": "user", "content": "What is Nexora?"}],
        [{"role": "user", "content": "Why hire him?"}],
    ]
    assert "You are Leo" in calls.log[0]["system"]


def test_a_failure_prints_advice_and_the_run_continues(settings, calls, capsys):
    calls.error = llm.LLMError("upstream", "HTTP 401: check LLM_API_KEY")

    code = run(settings, ["One?", "Two?"])

    out = capsys.readouterr().out
    assert code == 1
    assert out.count("No answer (upstream)") == 2  # it kept going after the first failure
    assert "check LLM_API_KEY" in out


def test_show_prompt_prints_the_instructions_without_asking_the_ai(settings, calls, capsys):
    assert ask.show_prompt(settings) == 0

    out = capsys.readouterr().out
    assert out.startswith("You are Leo")
    assert "Example answers" in out  # the knowledge files are included
    assert "tokens]" in out
    assert calls.log == []


def test_main_without_a_question_shows_the_help(monkeypatch, settings, capsys):
    monkeypatch.setattr(ask, "get_settings", lambda: settings)
    assert ask.main([]) == 2
    assert "--examples" in capsys.readouterr().out


def test_main_refuses_to_ask_when_the_settings_are_incomplete(monkeypatch, settings, capsys):
    from dataclasses import replace

    monkeypatch.setattr(ask, "get_settings", lambda: replace(settings, api_key=""))
    assert ask.main(["Hello?"]) == 1
    assert "LLM_API_KEY is not set" in capsys.readouterr().out


def test_the_example_set_uses_the_owner_first_name(monkeypatch, settings, calls, capsys):
    monkeypatch.setattr(ask, "get_settings", lambda: settings)

    assert ask.main(["--examples"]) == 0

    questions = [c["messages"][0]["content"] for c in calls.log]
    assert len(questions) == len(ask.EXAMPLE_QUESTIONS)
    assert "Tell me about Anshu." in questions
    assert not any("{first}" in q for q in questions)
