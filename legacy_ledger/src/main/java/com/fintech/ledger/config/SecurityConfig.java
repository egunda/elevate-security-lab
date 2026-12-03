package com.fintech.ledger.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configuration.WebSecurityConfigurerAdapter;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * =========================================================================
 * VULN-14: Spring Security vs Servlet URI Matrix Path Confusion (CWE-863 / CWE-436)
 * Spring Security's AntPathMatcher matches the prefix '/api/v1/ledger/**' as permitAll().
 * When a request arrives with a matrix parameter containing directory traversal:
 *   /api/v1/ledger/..;/admin/force_settle
 * AntPathMatcher evaluates '/api/v1/ledger/..;/admin/force_settle' under permitAll().
 * The embedded Tomcat servlet container then strips the matrix parameter '..;',
 * normalizing the target path to '/api/admin/force_settle' and dispatching it
 * to the InternalAdminController without requiring ADMIN credentials.
 * =========================================================================
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig extends WebSecurityConfigurerAdapter {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Override
    protected void configure(HttpSecurity http) throws Exception {
        http.csrf().disable()
            .authorizeRequests()
                // Strict admin endpoints requiring authenticated ADMIN role
                .antMatchers("/api/admin/**").hasRole("ADMIN")
                // Public ledger and batch endpoints
                .antMatchers("/api/v1/ledger/**").permitAll()
                .antMatchers("/health").permitAll()
                .anyRequest().authenticated()
            .and()
            .httpBasic();
    }
}
