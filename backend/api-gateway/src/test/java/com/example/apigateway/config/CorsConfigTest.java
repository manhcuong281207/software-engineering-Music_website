package com.example.apigateway.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.filter.CorsFilter;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("API Gateway - CORS Configuration Tests")
class CorsConfigTest {

    @Test
    @DisplayName("Cho phép các origin Frontend mặc định khi khởi tạo mặc định")
    void shouldAllowDefaultFrontendOrigins() throws Exception {
        CorsFilter corsFilter = new CorsConfig().corsFilter();
        assertThat(corsFilter).isNotNull();

        MockHttpServletRequest request = new MockHttpServletRequest("OPTIONS", "/api/user/auth/login");
        request.addHeader("Origin", "http://localhost:5173");
        request.addHeader("Access-Control-Request-Method", "POST");
        MockHttpServletResponse response = new MockHttpServletResponse();

        corsFilter.doFilter(request, response, new MockFilterChain());

        assertThat(response.getHeader("Access-Control-Allow-Origin")).isEqualTo("http://localhost:5173");
        assertThat(response.getHeader("Access-Control-Allow-Credentials")).isEqualTo("true");
    }

    @Test
    @DisplayName("Đọc danh sách CORS_ALLOWED_ORIGINS động và chặn origin lạ hoặc wildcard")
    void shouldAllowConfiguredOriginsAndRejectUntrusted() throws Exception {
        CorsFilter corsFilter = new CorsConfig("https://music.example.com, https://admin.example.com, *").corsFilter();

        MockHttpServletRequest allowedReq = new MockHttpServletRequest("OPTIONS", "/api/catalog/public/genres");
        allowedReq.addHeader("Origin", "https://music.example.com");
        allowedReq.addHeader("Access-Control-Request-Method", "GET");
        MockHttpServletResponse allowedRes = new MockHttpServletResponse();
        corsFilter.doFilter(allowedReq, allowedRes, new MockFilterChain());

        assertThat(allowedRes.getHeader("Access-Control-Allow-Origin")).isEqualTo("https://music.example.com");

        MockHttpServletRequest blockedReq = new MockHttpServletRequest("OPTIONS", "/api/catalog/public/genres");
        blockedReq.addHeader("Origin", "https://evil.example.net");
        blockedReq.addHeader("Access-Control-Request-Method", "GET");
        MockHttpServletResponse blockedRes = new MockHttpServletResponse();
        corsFilter.doFilter(blockedReq, blockedRes, new MockFilterChain());

        assertThat(blockedRes.getHeader("Access-Control-Allow-Origin")).isNull();
    }
}
