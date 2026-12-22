"""
test_config.py - reading settings from environment variables (config.py).

Each test passes a plain dict to load_settings(), so the real environment is never touched.
"""

import pytest

from app.config import DEV_ORIGINS, PRESETS, load_settings


# ── "Is Leo ready?"  Settings.problem says why not, in plain English ────────────


def test_nothing_set_tells_you_what_to_do():
    problem = load_settings({}).problem
    assert problem and "LLM_PROVIDER" in problem


def test_an_unknown_provider_is_named_in_the_message():
    assert "acme" in load_settings({"LLM_PROVIDER": "acme", "LLM_API_KEY": "k"}).problem


def test_a_missing_key_is_reported():
    assert load_settings({"LLM_PROVIDER": "gemini"}).problem == "LLM_API_KEY is not set."


def test_custom_needs_an_address_and_a_model():
    only_key = {"LLM_PROVIDER": "custom", "LLM_API_KEY": "k"}
    assert "LLM_BASE_URL" in load_settings(only_key).problem
    with_address = {**only_key, "LLM_BASE_URL": "http://x.test/v1"}
    assert "LLM_MODEL" in load_settings(with_address).problem
    assert load_settings({**with_address, "LLM_MODEL": "m"}).problem is None


def test_a_complete_configuration_has_no_problem(ready_env):
    assert load_settings(ready_env).problem is None


@pytest.mark.parametrize(
    "provider", [name for name in PRESETS if name not in ("custom", "openrouter")]
)
def test_presets_work_with_just_a_key(provider):
    # Presets bring their own address and model, so a key is all they need.
    assert load_settings({"LLM_PROVIDER": provider, "LLM_API_KEY": "k"}).problem is None


# ── The API key ─────────────────────────────────────────────────────────────────


def test_the_provider_specific_key_name_is_accepted():
    assert load_settings({"LLM_PROVIDER": "gemini", "GEMINI_API_KEY": "abc"}).api_key == "abc"


def test_llm_api_key_wins_when_both_names_are_set():
    env = {"LLM_PROVIDER": "gemini", "LLM_API_KEY": "first", "GEMINI_API_KEY": "second"}
    assert load_settings(env).api_key == "first"


def test_the_provider_name_is_not_case_sensitive():
    assert load_settings({"LLM_PROVIDER": " Gemini ", "LLM_API_KEY": "k"}).provider == "gemini"


# ── Allowed websites ────────────────────────────────────────────────────────────


def test_allowed_origins_are_tidied():
    env = {"ALLOWED_ORIGINS": " https://One.test/ , https://two.test "}
    assert load_settings(env).allowed_origins == ("https://one.test", "https://two.test")


def test_without_a_setting_only_the_development_addresses_are_allowed():
    assert load_settings({}).allowed_origins == DEV_ORIGINS


# ── Numbers and switches ────────────────────────────────────────────────────────


def test_numbers_get_the_right_type():
    s = load_settings({"RATE_LIMIT": "5", "LLM_TIMEOUT_SECONDS": "7"})
    assert s.rate_limit == 5 and isinstance(s.rate_limit, int)
    assert s.timeout_s == 7.0 and isinstance(s.timeout_s, float)


def test_a_bad_number_falls_back_to_the_default():
    s = load_settings({"RATE_LIMIT": "many", "LLM_MAX_TOKENS": ""})
    assert s.rate_limit == 20
    assert s.max_tokens == 2048


@pytest.mark.parametrize(
    "raw, expected", [("0.4", 0.4), ("0", 0.0), ("2", 2.0), ("", None), ("hot", None), ("3", None)]
)
def test_temperature_is_optional_and_checked(raw, expected):
    assert load_settings({"LLM_TEMPERATURE": raw}).temperature == expected
    assert load_settings({}).temperature is None  # not set means: send none


@pytest.mark.parametrize(
    "raw, expected", [("1", True), ("true", True), ("YES", True), ("0", False), ("", False)]
)
def test_the_debug_switch(raw, expected):
    assert load_settings({"DEBUG": raw}).debug is expected


# ── Extra request fields ────────────────────────────────────────────────────────


def test_extra_body_must_be_a_json_object():
    for bad in ("[1, 2]", "not json"):
        assert "LLM_EXTRA_BODY" in load_settings({"LLM_EXTRA_BODY": bad}).problem


def test_extra_body_replaces_the_preset_extras():
    base = {"LLM_PROVIDER": "gemini", "LLM_API_KEY": "k"}
    assert load_settings(base).extra_body == {"reasoning_effort": "low"}
    assert load_settings({**base, "LLM_EXTRA_BODY": "{}"}).extra_body == {}
    assert load_settings({**base, "LLM_EXTRA_BODY": '{"x": 1}'}).extra_body == {"x": 1}
