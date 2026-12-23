package be.leludificateur.lovegarden;
import org.junit.Test;
import static org.junit.Assert.*;

public class OfferPolicyTest {
    @Test public void acceptsBothPeriods(){
        assertTrue(OfferPolicy.accepts("monthly","monthly",null,"EUR","P1M",3990000L));
        assertTrue(OfferPolicy.accepts("annual","annual",null,"EUR","P1Y",39990000L));
    }
    @Test public void neverSubstitutesAnotherPriceOrPeriod(){
        assertFalse(OfferPolicy.accepts("monthly","annual",null,"EUR","P1Y",39990000L));
        assertFalse(OfferPolicy.accepts("annual","annual",null,"EUR","P1M",39990000L));
        assertFalse(OfferPolicy.accepts("monthly","monthly",null,"EUR","P1M",4990000L));
        assertFalse(OfferPolicy.accepts("monthly","monthly",null,"USD","P1M",3990000L));
        assertFalse(OfferPolicy.accepts("annual","annual","trial","EUR","P1Y",39990000L));
        assertFalse(OfferPolicy.accepts("restore","restore",null,"EUR","P1Y",39990000L));
    }
}
